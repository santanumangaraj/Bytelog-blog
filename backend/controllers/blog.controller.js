import blog from "../models/blog.js"
import { deleteABlog, getAllBlogs, getBlogById, getBlogBySlug, getRelatedBlogs, getUserBlogs, incrementBlogView, publishBlog, toggleBlogStatus, updateABlog } from "../services/blog.service.js"
import { completeRequest, deleteRequest } from "../services/idempotency.service.js"
import {ApiError} from "../utils/ApiError.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { asyncHandler } from "../utils/asyncHandler.js"


const publish = asyncHandler(async(req , res)=>{

    try {
        const { blog: newBlog, status } = await publishBlog(req.user,req.body,req.files)
        res.locals.imageQueued = true

        if(!newBlog){
            throw new ApiError(500,"Something went wrong while uploading the blog!!")
        }

        // `status` is where the blog ends up once its image is processed:
        // "pending" means it waits for an admin to approve it.
        const response = new ApiResponse(
            201,
            { ...newBlog.toJSON(), status },
            status === "pending"
                ? "Submitted for review. It goes live once an admin approves it."
                : "Blog published successfully"
        );
    
        await completeRequest(
            req.idempotencyKey,
            {
                statusCode: 201,
                body: response
            }
        )
    
        return res
        .status(202)
        .json(
            response
        )
    } catch (error) {
        await deleteRequest(req.idempotencyKey);
        throw error;
    }
})

const getBlog = asyncHandler(async (req, res)=>{

    const blog = await getBlogById(req.params, req.user)

    if(!blog){
        throw new ApiError(404,"Blog not found")
    }

    return res
    .status(200)
    .json(
        new ApiResponse(200,blog,"Blog fetched successfully")
    )
})

const fetchedAllBlogs = asyncHandler(async(req,res)=>{

    const {rows,pagination} = await getAllBlogs(req.query)

    return res
    .status(200)
    .json(
        new ApiResponse(200,{
            pagination,
            rows
        },
        !rows?.length? "No blogs found!!":"blogs loaded successfully"
        )
    )
})

const delBlog = asyncHandler(async (req,res)=>{
    
    const deletedBlog = await deleteABlog(req.params,{
        id:req.user?.id,
        role: req.user.role
    })

    return res
    .status(200)
    .json(
        new ApiResponse(200,deletedBlog,"Blog deleted successfully")
    )
})

const fetchedBlogBySlug = asyncHandler(async(req,res)=>{
    
    const blog = await getBlogBySlug(req.params, req.user)

    return res
    .status(200)
    .json(
        new ApiResponse(200,blog,"Blog by slug fetched successfully")
    )
    
})

const fetchedOwnerBlogs = asyncHandler(async(req,res)=>{

    const {rows,pagination} = await getUserBlogs(req.user?.id,req.query)

    return res
    .status(200)
    .json(
        new ApiResponse(200,{
            pagination,
            rows
        },
        !rows?.length? "No blogs found!!":"User blogs loaded successfully"
        )
    )
})

const updateBlog = asyncHandler(async(req,res)=>{

    const updatedBlog = await updateABlog(req.params,req.body,req.user?.id,req.files,req.user?.role)
    res.locals.imageQueued = Boolean(req.files?.coverImage?.length)

    return res.status(200).json(
        new ApiResponse(200, updatedBlog, "Blog details updated successfully")
    )
})

const toggleStatus = asyncHandler(async(req,res)=>{

    const {blog,msg} = await toggleBlogStatus(req.params,req.body,req.user);
    return res
    .status(200)
    .json(
        new ApiResponse(200,blog,msg)
    )
})

const incrementView = asyncHandler(async(req,res)=>{
    const count = await incrementBlogView(req.params);

    return res
    .status(200)
    .json(
        new ApiResponse(200,count)
    )
})

const fetchedRelatedBlogs = asyncHandler(async(req,res)=>{

    const relatedBlogs = await getRelatedBlogs(req.params)

    return res
    .status(200)
    .json(
        new ApiResponse(200,relatedBlogs,
            !relatedBlogs?.length? "No related blogs found":"Related blogs fetched successfully"
        )
    )
})

export {
    publish,
    getBlog,
    fetchedBlogBySlug,
    fetchedAllBlogs,
    delBlog,
    fetchedOwnerBlogs,
    updateBlog,
    toggleStatus,
    incrementView,
    fetchedRelatedBlogs
}