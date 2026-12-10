# LearnSeerah Content

Source files for [LearnSeerah](https://learnseerah.com). The web API reads the
content branch at runtime. The Capacitor app reads the same API.

## Authoring paths

| Path | Contents |
| --- | --- |
| `content/lessons/{locale}/` | Lessons and embedded quizzes |
| `content/sections/{locale}/` | Learn sections and guidebooks |
| `content/quiz/{locale}/` | Standalone quizzes |
| `content/glossary/{locale}/` | Terms and definitions |
| `content/references/{locale}/` | References and citations |
| `content/timeline/{locale}/{year}-event-{id}.mdx` | Event text and dates. English files own canonical map points. |
| `content/maps/{locale}/` | GeoJSON geometry, route lines and legacy map events |
| `frontend/{locale}.json` | UI dictionaries |
| `changelogs/changelog-{locale}.mdx` | App release notes |

Keep filenames and slugs stable across languages. Translate lessons with their
matching sections. Edit timeline MDX for changes to Chronicle event text.
[MDX rules](docs/contributing/mdx-content.md) · [Lesson authoring](docs/lesson-authoring.md)

## Published files

The content workflow publishes `paths/{locale}.json`, `paths/manifest.json`
and `content/chronicals/{locale}.timeline`. Preview reads `dev`. Production
reads `production`. `content/chronicle.json` supplies the legacy sheet URLs
used by installed clients. [Content publishing and map exports](docs/contributing/scripts.md)

## Contribute

Start from `dev`. Review each changed line and open a PR to `dev`.
After the content workflow publishes, check the change on the preview site.
Maintainers promote tested content to production. [Contribution workflow](CONTRIBUTING.md) · [Preview](https://dev.learnseerah.com)

Translate in your editor or use GitLocalize for UI dictionaries. Editors can
submit changes through Decap CMS. Report errors with the file, line and source.
[Translator guide](docs/contributing/translations.md) · [AI prompts](docs/contributing/translation-prompts.md) · [GitLocalize](https://gitlocalize.com/repo/10684) · [CMS](https://learnseerah.com/admin/) · [Issues](https://github.com/SultanZain/LearnSeerahContent/issues)

Bengali translations are under review. Thanks to Khaled Tanem for his
translation work. Bengali speakers can review changes on the preview site.
[Khaled Tanem](https://www.linkedin.com/in/khaled-tanim/)

If a PR is impractical, email the content type, title and text with subject
`[LearnSeerah] New Content Request`. [Email](mailto:sultan.zain004@outlook.com)

Content uses CC BY-SA 4.0. Treat contributors respectfully under the
Contributor Covenant. [License](https://creativecommons.org/licenses/by-sa/4.0/) · [Code of conduct](https://www.contributor-covenant.org/version/2/1/code_of_conduct.md) · [Contributors](https://github.com/SultanZain/LearnSeerahContent/graphs/contributors)
