import { getAdminBlogsList, getAdminDashboardData, getAdminUsersList, removeShareImage, removeUser, setBlogStatusAsAdmin, setShareImage, setUserRole, setUserStatus, setUserTrust } from "../services/admin.service.js"
import { getAdminReportsList, setReportStatus } from "../services/report.service.js"
import { getSettings, updateSettingsSection } from "../services/settings.service.js"
import { addTags, deleteTag, getAllTags, getTagRequests, reviewTagRequest, updateTag as saveTag } from "../services/tags.service.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { asyncHandler } from "../utils/asyncHandler.js"

const fetchedAdminBlogs = asyncHandler(async(req,res)=>{

    const data = await getAdminBlogsList(req.query)

    return res
    .status(200)
    .json(
        new ApiResponse(200,data,
            !data.rows?.length? "No blogs found!!":"Blogs loaded successfully"
        )
    )
})

const fetchedAdminUsers = asyncHandler(async(req,res)=>{

    const data = await getAdminUsersList(req.query)

    return res
    .status(200)
    .json(
        new ApiResponse(200,data,
            !data.rows?.length? "No users found!!":"Users loaded successfully"
        )
    )
})

const fetchedAdminDashboard = asyncHandler(async(req,res)=>{
    const data = await getAdminDashboardData(req.query)
    return res.status(200).json(new ApiResponse(200,data,"Dashboard loaded successfully"))
})

const changeBlogStatus = asyncHandler(async(req,res)=>{
    const data = await setBlogStatusAsAdmin(req.params, req.body)
    return res.status(200).json(new ApiResponse(200,data,"Blog status updated"))
})

const changeUserRole = asyncHandler(async(req,res)=>{
    const data = await setUserRole(req.user.id, req.params, req.body)
    return res.status(200).json(new ApiResponse(200,data,"User role updated"))
})

const changeUserStatus = asyncHandler(async(req,res)=>{
    const data = await setUserStatus(req.user.id, req.params, req.body)
    return res.status(200).json(new ApiResponse(200,data,"User status updated"))
})

const changeUserTrust = asyncHandler(async(req,res)=>{
    const data = await setUserTrust(req.user.id, req.params, req.body)
    return res.status(200).json(new ApiResponse(200,data,data.trusted ? "Author trusted" : "Author trust removed"))
})

const deleteUser = asyncHandler(async(req,res)=>{
    const data = await removeUser(req.user.id, req.params)
    return res.status(200).json(new ApiResponse(200,data,"User deleted"))
})

const fetchedAdminReports = asyncHandler(async(req,res)=>{
    const data = await getAdminReportsList(req.query)
    return res.status(200).json(new ApiResponse(200,data,"Reports loaded successfully"))
})

const changeReportStatus = asyncHandler(async(req,res)=>{
    const data = await setReportStatus(req.user.id, req.params, req.body)
    return res.status(200).json(new ApiResponse(200,data,"Report updated"))
})

const fetchedAdminSettings = asyncHandler(async(req,res)=>{
    const data = await getSettings()
    return res.status(200).json(new ApiResponse(200,data,"Settings loaded"))
})

const saveSettingsSection = asyncHandler(async(req,res)=>{
    const data = await updateSettingsSection(req.params.section, req.body)
    return res.status(200).json(new ApiResponse(200,data,"Settings saved"))
})

const fetchedAdminTags = asyncHandler(async(req,res)=>{
    const data = await getAllTags()
    return res.status(200).json(new ApiResponse(200,data,"Tags loaded"))
})

const createTags = asyncHandler(async(req,res)=>{
    const data = await addTags(req.body.tags)
    const n = data.created.length
    return res.status(201).json(new ApiResponse(201,data,n ? `Added ${n} tag${n === 1 ? "" : "s"}` : "Those tags already exist"))
})

const updateTag = asyncHandler(async(req,res)=>{
    const data = await saveTag(req.params, req.body)
    return res.status(200).json(new ApiResponse(200,data,"Tag updated"))
})

const removeTag = asyncHandler(async(req,res)=>{
    const data = await deleteTag(req.params, req.query)
    return res.status(200).json(new ApiResponse(200,data,"Tag deleted"))
})

const fetchedTagRequests = asyncHandler(async(req,res)=>{
    const data = await getTagRequests()
    return res.status(200).json(new ApiResponse(200,data,"Tag requests loaded"))
})

const reviewTagRequestAsAdmin = asyncHandler(async(req,res)=>{
    const data = await reviewTagRequest(req.user, req.params, req.body)
    return res.status(200).json(new ApiResponse(200,data,data.status === "approved" ? `Added ${data.tag?.name}` : "Request rejected"))
})

const uploadShareImage = asyncHandler(async(req,res)=>{
    const data = await setShareImage(req.file)
    return res.status(200).json(new ApiResponse(200,data,"Share image updated"))
})

const deleteShareImage = asyncHandler(async(req,res)=>{
    const data = await removeShareImage()
    return res.status(200).json(new ApiResponse(200,data,"Share image removed"))
})

export {
    fetchedAdminTags,
    createTags,
    updateTag,
    removeTag,
    fetchedTagRequests,
    reviewTagRequestAsAdmin,
    uploadShareImage,
    deleteShareImage,
    fetchedAdminReports,
    changeReportStatus,
    fetchedAdminSettings,
    saveSettingsSection,
    fetchedAdminBlogs,
    fetchedAdminUsers,
    fetchedAdminDashboard,
    changeBlogStatus,
    changeUserRole,
    changeUserStatus,
    changeUserTrust,
    deleteUser,
}
