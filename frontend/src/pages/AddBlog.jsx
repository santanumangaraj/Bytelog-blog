import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {  faCircleExclamation, faCircleCheck } from "@fortawesome/free-solid-svg-icons";
import { createBlog, getAllTags } from "../routes/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { CYAN, PINK } from "../components/blog/blogUi.jsx";
import VerifyEmailNotice from "../components/common/VerifyEmailNotice.jsx";
import AddBlogHeader from "../components/addBlog/AddBlogHeader.jsx";
import BlogTitleInput from "../components/addBlog/BlogTitleInput.jsx";
import BlogExcerpt from "../components/addBlog/BlogExcerpt.jsx";
import BlogContentEditor from "../components/addBlog/BlogContentEditor.jsx";
import BlogCoverUpload, { validateCoverFile } from "../components/addBlog/BlogCoverUpload.jsx";
import BlogSettings from "../components/addBlog/BlogSettings.jsx";
import BlogPreview from "../components/addBlog/BlogPreview.jsx";
import BlogForm from "../components/blog/BlogForm.jsx"
import { getApiErrorMessage, getFieldErrors } from "../components/addBlog/apiError.js";

const INITIAL_FORM = {
  title: "",
  excerpt: "",
  content: "",
  // blog_type: "",
  status: "draft",
};

const AddBlog = () => {
  const navigate = useNavigate();
  const inAdmin = useLocation().pathname.startsWith("/admin");
  const { user } = useAuth();

  const [form, setForm] = useState(INITIAL_FORM);
  const [tags, setTags] = useState([]);
  const [availableTags, setAvailableTags] = useState([]);
  const [coverFile, setCoverFile] = useState(null);
  const [coverUrl, setCoverUrl] = useState("");
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [success, setSuccess] = useState("");
  const [mode, setMode] = useState("edit");
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const submitting = useRef(false);

  const setField = useCallback((key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => (prev[key] ? { ...prev, [key]: undefined } : prev));
    setSavedAt(null);
  }, []);

  /* the predefined tag list to pick from — fetched once, best-effort */
  useEffect(() => {
    getAllTags()
      .then((res) => setAvailableTags(res.data?.data ?? []))
      .catch(() => setAvailableTags([]));
  }, []);

  /* object URL lifecycle for the cover preview */
  useEffect(() => {
    if (!coverFile) {
      setCoverUrl("");
      return undefined;
    }
    const url = URL.createObjectURL(coverFile);
    setCoverUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [coverFile]);

  const isDirty = useMemo(
    () =>
      Boolean(
        form.title.trim() ||
          form.excerpt.trim() ||
          form.content.trim() ||
          // form.blog_type ||
          tags.length ||
          coverFile,
      ),
    [form, tags, coverFile],
  );

  /* unsaved-changes warning (browser-level, no extra state library) */
  useEffect(() => {
    if (!isDirty || savedAt) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty, savedAt]);

  if (!user) {
    return <Navigate to="/login" replace state={{ from: "/add" }} />;
  }

  const handleCoverSelect = (file) => {
    const message = validateCoverFile(file);
    if (message) {
      setErrors((prev) => ({ ...prev, coverImage: message }));
      return;
    }
    setErrors((prev) => ({ ...prev, coverImage: undefined }));
    setCoverFile(file);
    setSavedAt(null);
  };

  const validate = (forPublish) => {
    const next = {};
    if (!form.title.trim()) next.title = "Title is required.";
    else if (form.title.trim().length < 5)
      next.title = "Title should be at least 5 characters.";

    if (forPublish) {
      if (!form.content.trim()) next.content = "Blog content is required.";
      else if (form.content.trim().length < 50)
        next.content = "Write at least 50 characters before publishing.";
      if (!form.excerpt.trim()) next.excerpt = "Excerpt is required to publish.";
      // if (!form.blog_type) next.blog_type = "Choose a blog type.";
      if (!coverFile) next.coverImage = "A cover image is required to publish.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (status) => {
    if (submitting.current) return;

    const forPublish = status === "published";
    setFormError("");
    setSuccess("");

    if (!validate(forPublish)) {
      setFormError("Please fix the highlighted fields.");
      setMode("edit");
      return;
    }

    submitting.current = true;
    forPublish ? setPublishing(true) : setSaving(true);

    try {
      const data = new FormData();
      data.append("title", form.title.trim());
      data.append("excerpt", form.excerpt.trim());
      data.append("content", form.content);
      // if (form.blog_type) data.append("blog_type", form.blog_type);
      data.append("status", status);
      if (tags.length) data.append("tags", JSON.stringify(tags));
      if (coverFile) data.append("coverImage", coverFile);

      const res = await createBlog(data);
      const created = res?.data?.data;

      if (forPublish) {
        const message =
          created?.status === "pending"
            ? "Submitted for review. It goes live once an admin approves it."
            : "Your blog has been published.";
        setSuccess(message);
        if (inAdmin) navigate("/admin/blogs");
        else if (created?.id) navigate(`/blog/${created.slug}`, { state: { flash: message } });
        else navigate("/blogs");
        return;
      }

      setForm((prev) => ({ ...prev, status: "draft" }));
      setSavedAt(Date.now());
      setSuccess("Draft saved.");
    } catch (err) {
      const fieldErrors = getFieldErrors(err);
      if (Object.keys(fieldErrors).length) setErrors(fieldErrors);
      setFormError(getApiErrorMessage(err));
      setMode("edit");
    } finally {
      submitting.current = false;
      setSaving(false);
      setPublishing(false);
    }
  };

  return (
    <main className="min-h-screen bg-base-200/40">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <AddBlogHeader
          saving={saving}
          publishing={publishing}
          savedAt={savedAt}
          onSaveDraft={() => submit("draft")}
          onPublish={() => submit("published")}
        />

        <VerifyEmailNotice className="mt-6" />

        {(formError || success) && (
          <div
            role="status"
            className={`mt-6 flex items-start gap-3 rounded-2xl px-4 py-3 text-sm ${
              formError
                ? "bg-error/10 text-error"
                : "bg-success/10 text-success"
            }`}
          >
            <FontAwesomeIcon
              icon={formError ? faCircleExclamation : faCircleCheck}
              className="mt-0.5"
            />
            <span>{formError || success}</span>
          </div>
        )}

        <BlogForm
          form={form}
          status={form.status}
          errors={errors}
          mode={mode}
          onModeChange={setMode}
          onFieldChange={setField}
          coverFile={coverFile}
          coverPreviewUrl={coverUrl}
          onCoverSelect={handleCoverSelect}
          onCoverRemove={() => {
            setCoverFile(null);
            setSavedAt(null);
          }}
          author={user?.fullName || user?.username || user?.name}
          tags={tags}
          onTagsChange={(next) => {
            setTags(next);
            setSavedAt(null);
          }}
          availableTags={availableTags}
        />
      </div>
    </main>
  );
};

export default AddBlog;