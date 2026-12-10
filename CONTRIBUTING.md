# Submit and review content changes

1. Branch from `dev`. Name the branch after the change, such as
   `fix/ur-badr-events` or `translation/id-first-lessons`.
2. Edit the source files. Preserve filenames, section links, citations,
   question IDs and MDX structure.
3. Read every changed line before pushing. Check AI drafts against the source.
   State your review status and flag uncertain wording in the PR.
4. Open a PR to `dev` with the language, file scope and source revision.
5. After merge, wait for **Publish content indexes and Chronicle archives**.
   Test the change on the preview site. Maintainers promote reviewed content
   to `production`. [Preview](https://dev.learnseerah.com)

Translate lessons with their sections. Keep each lesson unit name consistent.
For maps and Chronicle, translate the timeline MDX. Maintainers handle map
geometry. The workflow generates the Studio archive. New locales need an
index and app language registration. [Translator guide](docs/contributing/translations.md)

Use the PR template for scope, validation and review. [PR template](.github/pull_request_template.md) · [Agent rules](AGENTS.md)
