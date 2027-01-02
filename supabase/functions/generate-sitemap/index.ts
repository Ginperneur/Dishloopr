// The sitemap is made during the build (scripts/generate-sitemap.mjs) and served as a static file.
// Building it here ran out of compute (WORKER_RESOURCE_LIMIT), so this old address only points there.
Deno.serve(() => Response.redirect("https://dishloopr.com/sitemap.xml", 301));
