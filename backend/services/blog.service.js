import { Model, Op } from "sequelize"
import { blogImageUploadQueue, delBlogImgQueue } from "../queues/blog.queue.js"
import { createBlog, deleteBlogs, findAndCountAllBlogs, findBlogByPk, findBlogsByIds, findOneBlog, incrementBlogViews, updateBlog } from "../repository/blog.repository.js"
import { findBlogIdsByTagSlug, findRelatedBlogIds } from "../repository/tags.repository.js"
import { attachTagsToBlog } from "./tags.service.js"
import { ApiError } from "../utils/ApiError.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { generateExcerpt } from "../utils/excerpt.utils.js"
import createUniqueSlug from "../utils/slug.utils.js"
import { createCacheData, deleteCache, getCacheData } from "./redisCache.js"
import { acquireLock } from "../cache/redisLock.js"
import { cacheAside } from "../cache/cacheAside.js"
import {  cacheKey } from "../cache/cacheKey.js"
import { getSettings } from "./settings.service.js"

const TAG_ATTRIBUTES = ["id", "name", "slug"]
const tagsInclude = () => ({
    association: "tags",
    attributes: TAG_ATTRIBUTES,
    through: { attributes: [] },
})

// `tag` filter narrows by slug — resolved to concrete blog IDs up front
// (rather than a required belongsToMany include) so it doesn't distort
// findAndCountAll's LIMIT/COUNT when a blog carries more than one tag.
const applyTagFilter = async (where, tag) => {
    if (!tag) return where

    const blogIds = await findBlogIdsByTagSlug(tag)
    return { ...where, id: { [Op.in]: blogIds.length ? blogIds : [-1] } }
}



// What "publish" really means for this author, from the admin settings:
// - email verification required and not verified -> refused
// - approval required and author not trusted -> "pending" (admin reviews it)
// Admins always publish directly. Any other status passes through.
const resolvePublishStatus = async (user, requested) => {
    if (requested !== "published" || user.role === "ADMIN") return requested

    const { security, moderation } = await getSettings()

    if (security.requireEmailVerification && !user.emailVerified) {
        throw new ApiError(403, "Please verify your email address before publishing")
    }
    if (moderation.requireApprovalForNewAuthors && !user.trustedAuthor) {
        return "pending"
    }
    return "published"
}

const publishBlog = async(user,{title,content,status,tags,date},{coverImage})=>{

        if(!title || !content){
            throw new ApiError(400,"All fields are required")
        }

        if (!coverImage || !Array.isArray(coverImage) || coverImage.length === 0 || !coverImage[0].path) {
            throw new ApiError(400, "Cover image is required");
        }

        // Checked before anything is saved, so a refused publish leaves no blog behind.
        const finalStatus = await resolvePublishStatus(user, status ?? "draft")
        const userId = user.id

        if (date && user.role !== "ADMIN") {
            throw new ApiError(403, "Only admins can set a post's date")
        }

        const slug = await createUniqueSlug(title);
        const excerpt =await  generateExcerpt(content);

        const blog = await createBlog({
            title,
            content,
            slug,
            excerpt,
            author:userId,
            ...(date ? { createdAt: date } : {}),
        })

        if(tags?.length){
            await attachTagsToBlog(blog, tags)
        }

        await deleteCache("cache:blogs:*")
        
        await blogImageUploadQueue.add("blog-image-process",{
            blogId: blog.id,
            status: finalStatus,
            postedAt: date ? new Date(date).toISOString() : null,
            tempFilePath: coverImage[0].path,
            originalFileName: coverImage[0].originalname,
        },
        {
            attempts: 5,
            jobId: `blog-image-${blog.id}`,
            backoff: {
                type: "exponential",
                delay: 5000
            },
            removeOnComplete: true,
            removeOnFail: false
        })

        // The blog row is still "draft" until the image worker sets finalStatus.
        return { blog, status: finalStatus }
}

// Only the author or an admin may see a blog that isn't published.
// Everyone else gets the same 404 as a blog that doesn't exist.
const assertCanView = (blog, viewer) => {
    if (blog.status === "published") return

    const isOwner = viewer?.id !== undefined && blog.author === viewer.id
    const isAdmin = viewer?.role === "ADMIN"

    if (!isOwner && !isAdmin) {
        throw new ApiError(404,"Blog not found!!")
    }
}

const getBlogById = async ({blogId}, viewer)=>{

    if(!blogId){
        throw new ApiError(400,"Blog id is required")
    }

    const blog = await findBlogByPk(blogId)

    if(blog){
        assertCanView(blog, viewer)
    }

    return blog;
}

const getAllBlogs =async ({page=1,limit=10, query,tag,sortBy="createdAt",sortType="desc"})=>{

    const pageNum = Number(page)
    const limitNum = Number(limit)
    const offset = (pageNum-1) * limitNum;

    const filters = {page,limit, query,tag,sortBy,sortType}

    return await cacheAside({
        key: cacheKey.getAllBlogs(filters),
        ttl: 60,
        loader: async ()=>{
            let where = {
                status: "published",
            };

            where = await applyTagFilter(where, tag)

            if(query){
                where[Op.or] = [
                    {
                        title:{
                            [Op.like]: `%${query}%`
                        },
                    },
                    {
                        slug:{
                            [Op.like]: `%${query}%`
                        },
                    },
                    {
                        "$authorDetails.fullName$": {
                            [Op.like]: `%${query}%`,
                        },
                    },
                ]
            }
        
            const allowedSortFields = ["createdAt", "title","views","publishedAt"];
            const order = [];
        
            if (allowedSortFields.includes(sortBy)) {
                order.push([
                    sortBy,
                    sortType.toLowerCase() === "asc" ? "asc" : "desc",
                ]);
            } else {
                order.push(["createdAt", "DESC"]);
            }

            const include = [{
                association:"authorDetails",
                attributes: ["id","username","fullName","avatarImageUrl"]
            }, tagsInclude()]


            const {rows,count } = await findAndCountAllBlogs({
                where,
                include,
                order,
                offset,
                limit: limitNum,
            });
        
        
            const AllBlogsdata = { 
                    rows,
                    pagination: {
                        totalBlogs: count,
                        currentPage: pageNum,
                        totalPages: Math.ceil(count / limitNum),
                        limit: limitNum,
                    }
                }

            return AllBlogsdata
        }    
    })    

}

const deleteABlog = async ({blogId},requester)=>{

    if(!blogId){
        throw new ApiError(400,"Blog id is required")
    }

    const getBlog = await findBlogByPk(blogId)

    if(!getBlog){
        throw new ApiError(404,"Blog not found!!")
    }

    if(getBlog.author !== requester.id && requester.role !== "ADMIN"){
        throw new ApiError(403,"Unauthorized to delete this blog")
    }

    await deleteBlogs(getBlog);

    await deleteCache("cache:blogs:*")

    await delBlogImgQueue.add("del-blog-img-process",{
            coverImageKey:getBlog.coverImageKey
        },
        {
            attempts: 5,
            backoff: {
                type: "exponential",
                delay: 5000
            },
            removeOnComplete: true,
            removeOnFail: false
        })

    return getBlog
}

const getBlogBySlug = async({slug}, viewer)=>{
    if(!slug){
        throw new ApiError(400,"Slug is required")
    }

    const blog = await cacheAside({
        key: cacheKey.getBlogBySlug(slug),
        ttl:60 * 5,
        loader:async()=>{

            // const getBlog = await findOneBlog({slug,status:"published"})
            const getBlog = await findOneBlog({slug}, [tagsInclude(), {
                association:"authorDetails",
                attributes: ["id","username","fullName","avatarImageUrl"]
            }])

            if(!getBlog){
                throw new ApiError(404,"Blog not found!!")
            }

            return getBlog
        }
    })

    // The cache holds the blog whatever its status; the visibility check runs
    // on every request so a draft/archived blog never leaks from the cache.
    assertCanView(blog, viewer)

    return blog
}

const RELATED_BLOGS_LIMIT = 3

const getRelatedBlogs = async({blogId})=>{
    if(!blogId){
        throw new ApiError(400,"Blog id is required")
    }

    return await cacheAside({
        key: cacheKey.getRelatedBlogs(blogId),
        ttl: 60 * 5,
        loader: async()=>{

            const blog = await findOneBlog({id:blogId}, [tagsInclude()])

            if(!blog || blog.status !== "published"){
                throw new ApiError(404,"Blog not found")
            }

            const tagIds = blog.tags?.map((t)=>t.id) ?? []

            if(!tagIds.length){
                return []
            }

            const relatedBlogIds = await findRelatedBlogIds({
                blogId,
                tagIds,
                limit: RELATED_BLOGS_LIMIT,
            })

            if(!relatedBlogIds.length){
                return []
            }

            const relatedBlogs = await findBlogsByIds({
                ids: relatedBlogIds,
                include: [{
                    association:"authorDetails",
                    attributes: ["id","username","fullName","avatarImageUrl"]
                }, tagsInclude()],
            })

            // findBlogsByIds' IN-clause doesn't preserve order — re-sort by the
            // shared-tag-count ranking findRelatedBlogIds already computed.
            const rankById = new Map(relatedBlogIds.map((id,i)=>[id,i]))
            return relatedBlogs.sort((a,b)=>rankById.get(a.id) - rankById.get(b.id))
        }
    })
}

const getUserBlogs = async(userId,{page=1,limit=10, query,tag,sortBy="createdAt",sortType="desc"})=>{

    if(!userId){
        throw new ApiError(400,"userid is required")
    }

    const pageNum = Number(page)
    const limitNum = Number(limit)
    const offset = (pageNum-1) * limitNum;

    let where ={}

    if(query){
        where.title={
            [Op.like]:`%${query}%`
        }
    }

    where.author = userId

    where = await applyTagFilter(where, tag)

    const allowedSortFields = ["createdAt", "title","views","publishedAt"];
    const order = [];

    if (allowedSortFields.includes(sortBy)) {
        order.push([
            sortBy,
            sortType.toLowerCase() === "asc" ? "asc" : "desc",
        ]);
    } else {
        order.push(["createdAt", "DESC"]);
    }


    const {rows,count } = await findAndCountAllBlogs({
        where,
        include: [tagsInclude()],
        order,
        offset,
        limit: limitNum,
    });
        
    const AllUsersBlogsdata = { 
        rows,
        pagination: {
            totalBlogs: count,
            currentPage: pageNum,
            totalPages: Math.ceil(count / limitNum),
            limit: limitNum,
        }
    }
    return AllUsersBlogsdata
}

const updateABlog = async({blogId},{title,content,excerpt,tags,date},userId,files,role)=>{

    if (!blogId) {
        throw new ApiError(400, "Blog id is required")
    }

    if (!title && !excerpt && !content && tags === undefined && !date) {
        throw new ApiError(400, "At least one field is required")
    }

    const targetBlog = await findBlogByPk(blogId)

    if(!targetBlog){
        throw new ApiError(404, "Blog not found!!")
    }

    if(targetBlog.author !== userId){
        throw new ApiError(403, "Unauthorized access!! Blog can be updated by author only")
    }

    if (date && role !== "ADMIN") {
        throw new ApiError(403, "Only admins can set a post's date")
    }

    await updateBlog(targetBlog, {
        title,
        excerpt,
        content,
        // the shown date; a published post's publish date moves with it
        ...(date && targetBlog.status === "published" ? { publishedAt: date } : {}),
    })
    // instance updates ignore createdAt (Sequelize keeps it read-only), so set it directly
    if(date) await targetBlog.constructor.update({ createdAt: date }, { where: { id: targetBlog.id }, silent: true })

    if(tags !== undefined){
        await attachTagsToBlog(targetBlog, tags)
    }

    const coverImage = files?.coverImage

    if (coverImage && Array.isArray(coverImage) && coverImage.length > 0 && coverImage[0].path) {
        await blogImageUploadQueue.add("blog-image-update-process", {
            blogId: targetBlog.id,
            oldCoverImageKey: targetBlog.coverImageKey,
            tempFilePath: coverImage[0].path,
            originalFileName: coverImage[0].originalname,
        },
        {
            attempts: 5,
            jobId: `blog-image-update-${targetBlog.id}`,
            backoff: {
                type: "exponential",
                delay: 5000
            },
            removeOnComplete: true,
            removeOnFail: false
        })
    }

    await deleteCache("cache:blogs:*")

    return targetBlog
}

const toggleBlogStatus =async ({blogId},{status: requested},user)=>{

    if(!blogId){
        throw new ApiError(400,"Blog id is required")
    }

    const blog = await findBlogByPk(blogId)

    if(!blog){
        throw new ApiError(404,"Blog not found")
    }

    if(blog.author !== user.id){
        throw new ApiError(403,"Unauthorized access!! Blog status can be update by author only")
    }

    // Asking to publish may become "pending" (see resolvePublishStatus).
    const status = await resolvePublishStatus(user, requested)

    if(blog.status === status){
        const msg = status === "pending" ? "This blog is already waiting for review" : `Blog was already in ${status} mode`
        return {blog:null,msg}
    }

    // Only a move INTO "published" stamps the date; anything else clears it.
    const publishedAt = status === "published" ? new Date() : null;

    await updateBlog(blog,{status:status,publishedAt})

    // Lists and the by-slug page are cached — drop them so a blog that was
    // just unpublished stops showing up straight away.
    await deleteCache("cache:blogs:*")

    const msg = status === "pending"
        ? "Submitted for review. It goes live once an admin approves it."
        : "Blog Published status update successfully"
    return {blog,msg}

}

const incrementBlogView = async({blogId})=>{
    if(!blogId){
        throw new ApiError(400,"Blog id is required")
    }

    const blog = await findBlogByPk(blogId)

    // Drafts, archived and deleted blogs don't collect views.
    if(!blog || blog.status !== "published"){
        throw new ApiError(404,"Blog not found")
    }

    await incrementBlogViews({blogId});

    // No cache drop here: dropping the by-slug cache on every view meant a
    // popular post was never served from cache. The cached count catches up
    // within the 5-minute TTL; the reader gets the fresh number in this reply.
    return blog.views + 1
}

export {
    publishBlog,
    getBlogById,
    getBlogBySlug,
    getAllBlogs,
    deleteABlog,
    getUserBlogs,
    updateABlog,
    toggleBlogStatus,
    incrementBlogView,
    getRelatedBlogs
}