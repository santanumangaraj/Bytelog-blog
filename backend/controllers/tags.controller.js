import { getAllTags, requestTag } from "../services/tags.service.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { asyncHandler } from "../utils/asyncHandler.js"

const fetchedAllTags = asyncHandler(async(req,res)=>{

    const tags = await getAllTags()

    return res
    .status(200)
    .json(
        new ApiResponse(200,tags,
            !tags?.length? "No tags found!!":"Tags loaded successfully"
        )
    )
})

const createTagRequest = asyncHandler(async(req,res)=>{
    const data = await requestTag(req.user, req.body)
    return res.status(201).json(new ApiResponse(201, data, "Thanks! An admin will review your tag request."))
})

export {
    fetchedAllTags,
    createTagRequest
}
