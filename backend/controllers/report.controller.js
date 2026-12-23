import { submitReport } from "../services/report.service.js"
import { getPublicSettings } from "../services/settings.service.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { asyncHandler } from "../utils/asyncHandler.js"

const createReport = asyncHandler(async (req, res) => {
    const data = await submitReport(req.user, req.body)
    return res.status(201).json(new ApiResponse(201, data, "Thanks, our team will review this report"))
})

const fetchedPublicSettings = asyncHandler(async (req, res) => {
    const data = await getPublicSettings()
    return res.status(200).json(new ApiResponse(200, data, "Settings loaded"))
})

export { createReport, fetchedPublicSettings }
