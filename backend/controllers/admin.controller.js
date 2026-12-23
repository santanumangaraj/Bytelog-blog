import { getAdminBlogsList, getAdminDashboardData, getAdminUsersList, removeUser, setBlogStatusAsAdmin, setUserRole, setUserStatus } from "../services/admin.service.js"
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

const deleteUser = asyncHandler(async(req,res)=>{
    const data = await removeUser(req.user.id, req.params)
    return res.status(200).json(new ApiResponse(200,data,"User deleted"))
})

export {
    fetchedAdminBlogs,
    fetchedAdminUsers,
    fetchedAdminDashboard,
    changeBlogStatus,
    changeUserRole,
    changeUserStatus,
    deleteUser,
}
