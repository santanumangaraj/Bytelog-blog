import redis from "../config/redis.js";


export const getCacheData = async(cacheKey)=>{

    const cacheData = await redis.get(cacheKey)
    return cacheData ? JSON.parse(cacheData) : null;
}

export const createCacheData = async(cacheKey,pagination,expiryTime)=>{
    return await redis.set(cacheKey,JSON.stringify(pagination),"EX",expiryTime)
}

export const deleteCache = async (pattern) => {
    const stream = redis.scanStream({
        match: pattern,
        count: 100,
    });

    const deletes = [];

    stream.on("data", (keys) => {
        if (keys.length) {
            deletes.push(redis.del(...keys));
        }
    });

    // "end" fires when scanning stops, not when the DELs finish: wait for both.
    await new Promise((resolve, reject) => {
        stream.on("end", resolve);
        stream.on("error", reject);
    });
    await Promise.all(deletes);
};