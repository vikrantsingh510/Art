export function selectHomepageJournal(items, { limit = 3 } = {}) {
  return (Array.isArray(items) ? items : [])
    .filter((blog) => blog && blog.slug && blog.title)
    .filter((blog) => !blog.status || blog.status === 'published')
    .slice(0, limit);
}
