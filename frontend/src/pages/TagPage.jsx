import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getAllBlogs, getAllTags } from "../routes/api.js";
import { Reveal, SectionHeading } from "../components/blog/blogUi.jsx";
import BlogCard from "../components/blog/BlogCard.jsx";
import BlogSkeleton from "../components/blog/BlogSkeleton.jsx";
import BlogPagination from "../components/blog/BlogPagination.jsx";
import StateCard, { BlogErrorState } from "../components/blog/StateCard.jsx";
import { TAG_GROUPS, OTHER_GROUP, groupKeyOf } from "../components/blog/tagGroups.js";
import usePublicSettings from "../hooks/usePublicSettings.js";

const PER_PAGE = 12;

const setMeta = (name, content) => {
    let el = document.head.querySelector(`meta[name="${name}"]`);
    if (!el) {
        el = document.createElement("meta");
        el.setAttribute("name", name);
        document.head.appendChild(el);
    }
    el.setAttribute("content", content);
};

// /tags/:slug — every published post with this tag, plus related tags from the same group.
const TagPage = () => {
    const { slug } = useParams();
    const navigate = useNavigate();
    const site = usePublicSettings();
    const [tags, setTags] = useState(null);
    const [page, setPage] = useState(1);
    const [blogs, setBlogs] = useState({ rows: [], pagination: {} });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        getAllTags()
            .then((res) => setTags(res.data?.data ?? []))
            .catch(() => setTags([]));
    }, []);

    useEffect(() => setPage(1), [slug]);

    const fetchBlogs = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const res = await getAllBlogs({ tag: slug, page, limit: PER_PAGE, sortBy: "createdAt", sortType: "desc" });
            const data = res.data.data;
            setBlogs({ rows: data?.rows ?? [], pagination: data?.pagination ?? {} });
        } catch (err) {
            setError(err);
        } finally {
            setLoading(false);
        }
    }, [slug, page]);

    useEffect(() => {
        fetchBlogs();
    }, [fetchBlogs]);

    const tag = tags?.find((t) => t.slug === slug);
    const group = [...TAG_GROUPS, OTHER_GROUP].find((g) => tag && g.key === groupKeyOf(tag)) ?? OTHER_GROUP;
    const total = Number(tag?.publishedCount) || 0;
    const related = (tags ?? [])
        .filter((t) => tag && t.slug !== slug && groupKeyOf(t) === group.key && Number(t.publishedCount) > 0)
        .sort((a, b) => !!b.featured - !!a.featured || Number(b.publishedCount) - Number(a.publishedCount))
        .slice(0, 8);

    // RootLayout sets the site-wide title in its own effect, which React runs after
    // this one; the microtask makes this page's title land last.
    const siteName = site?.siteName || "ByteLog";
    useEffect(() => {
        if (!tag) return;
        queueMicrotask(() => {
            document.title = `${tag.name} posts | ${siteName}`;
            setMeta("description", `${total} post${total === 1 ? "" : "s"} about ${tag.name} on ${siteName}.`);
        });
    }, [tag, total, siteName]);

    if (tags && !tag) {
        return (
            <main className="min-h-screen bg-base-200/40">
                <div className="mx-auto max-w-3xl px-4 py-20">
                    <StateCard title="Tag not found" description="This tag may have been renamed or removed." actionLabel="Browse all posts" onAction={() => navigate("/blogs")} />
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-screen bg-base-200/40">
            <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
                <nav aria-label="Breadcrumb" className="text-sm text-base-content/55">
                    <Link to="/blogs" className="hover:text-base-content">Blogs</Link>
                    <span className="mx-2">/</span>
                    <span>{group.label}</span>
                </nav>

                <header className="mt-4 rounded-3xl border border-base-300 bg-base-100 p-6 shadow-sm sm:p-10">
                    <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.2em] text-base-content/55 uppercase">
                        <span className="size-2.5 rounded-full" style={{ backgroundColor: group.color }} aria-hidden="true" />
                        {group.label}
                    </p>
                    <h1 className="font-barlow mt-2 text-4xl font-bold break-words text-base-content sm:text-5xl">
                        #{tag?.name ?? slug}
                    </h1>
                    <p className="mt-2 text-base-content/60">
                        {tags ? `${total} post${total === 1 ? "" : "s"}` : "…"}
                    </p>

                    {related.length > 0 && (
                        <div className="mt-6">
                            <p className="mb-2 text-xs font-semibold tracking-[0.14em] text-base-content/50 uppercase">Related topics</p>
                            <div className="flex flex-wrap gap-2">
                                {related.map((t) => (
                                    <Link
                                        key={t.slug}
                                        to={`/tags/${t.slug}`}
                                        className="rounded-full border border-base-300 px-3 py-1.5 text-sm font-semibold text-base-content/75 transition-colors hover:border-[#FF2DAA] hover:text-[#C8157F] dark:hover:text-[#FF6CC4]"
                                    >
                                        {t.name} <span className="font-normal opacity-60">{t.publishedCount}</span>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}
                </header>

                <section className="mt-12">
                    <SectionHeading label="Latest" title={`Posts tagged ${tag?.name ?? ""}`} />
                    {loading ? (
                        <BlogSkeleton />
                    ) : error ? (
                        <BlogErrorState onRetry={fetchBlogs} />
                    ) : !blogs.rows.length ? (
                        <StateCard title="No posts yet" description="Nobody has published a post with this tag yet." actionLabel="Browse all posts" onAction={() => navigate("/blogs")} />
                    ) : (
                        <>
                            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                                {blogs.rows.map((blog, i) => (
                                    <Reveal key={blog.id} delay={(i % 3) * 80}>
                                        <BlogCard blog={blog} onOpen={(b) => navigate(`/blog/${b.slug}`)} />
                                    </Reveal>
                                ))}
                            </div>
                            <BlogPagination
                                currentPage={blogs.pagination?.currentPage ?? page}
                                totalPages={blogs.pagination?.totalPages ?? 1}
                                onPageChange={(p) => {
                                    setPage(p);
                                    window.scrollTo({ top: 0, behavior: "smooth" });
                                }}
                            />
                        </>
                    )}
                </section>
            </div>
        </main>
    );
};

export default TagPage;
