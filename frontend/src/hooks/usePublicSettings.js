import { useEffect, useState } from "react";
import { getPublicSettings } from "../routes/api.js";

// One request per page load, shared by every component that asks.
let request = null;
const load = () => {
    request ??= getPublicSettings()
        .then((res) => res.data?.data ?? null)
        .catch(() => {
            request = null; // try again next time
            return null;
        });
    return request;
};

/* Public site settings (name, description, maintenance flag, share image,
   Google code, X handle, contact email, announcement). null until loaded. */
const usePublicSettings = () => {
    const [site, setSite] = useState(null);
    useEffect(() => {
        let alive = true;
        load().then((s) => alive && setSite(s));
        return () => {
            alive = false;
        };
    }, []);
    return site;
};

export default usePublicSettings;
