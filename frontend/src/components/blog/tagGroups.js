// Topic groups for tags (backend: tags.groupName). Order here is display order.
export const TAG_GROUPS = [
  { key: "tech", label: "Tech & coding", color: "#55DDE0" },
  { key: "learning", label: "Learning & work", color: "#F5B942" },
  { key: "life", label: "Life & everyday", color: "#FF2DAA" },
  { key: "ideas", label: "Ideas & money", color: "#8B5CF6" },
];
export const OTHER_GROUP = { key: "other", label: "Other", color: "#94A3B8" };

// [{ ...group, tags }] in display order, skipping empty groups.
export const groupTags = (tags = []) =>
  [...TAG_GROUPS, OTHER_GROUP]
    .map((g) => ({
      ...g,
      tags: tags.filter((t) => (TAG_GROUPS.some((x) => x.key === t.groupName) ? t.groupName : "other") === g.key),
    }))
    .filter((g) => g.tags.length);
