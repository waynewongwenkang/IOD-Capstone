# Raw Data — PatentView / USPTO

## Source
PatentView platform: https://patentview.org/
Data maintained by the United States Patent and Trademark Office (USPTO).

## Fields Used
| Field | Description |
|-------|-------------|
| `patentId` | Unique patent identifier |
| `title` | Patent title (used for NLP clustering) |
| `abstract` | Patent abstract (used for NLP clustering) |
| `publicationYear` | Year patent was published |
| `forwardCitationCount` | Number of forward citations received |

## Notes
- Raw files are not committed to the repository if they exceed GitHub's file size limits.
- Place source CSV/JSON files here before running Phase 1 notebook.
- All processed outputs are stored in `data/outputs/` as Parquet files.
