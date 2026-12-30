# The linked Excel's address and columns are fixed once files are out

Staff download "Materials in Excel" once and keep it (#97). Each copy holds the address it pulls from, `/api/materials` on the server it was downloaded from, and staff build formulas on its columns. We can't reach those copies to change them. So we decided:

- **The address stays.** `/api/materials` keeps answering with one HTML table, nothing else on the page, whatever else changes in the API.
- **Columns are only added, at the end.** None is renamed, moved or removed. The order was settled on 30 Dec 2026, on the understanding that C&C had no copies yet: when it is needed and for whom first; the FW number, version and "Last refreshed" at the end.
- **The look comes from the page.** Heading colour, shading and lines are sent with the rows, so they can change without a new download. Their meaning can't: the About sheet in every copy says that shading means something to check and a darker line means the next FW. Column widths are in the file too.
- **The link names a computer, never `localhost`.** A file downloaded on the server itself gets the server's computer name, so it also works for whoever it is passed to.

## Considered options

- **A one-off Excel export**: nothing to keep stable, but staff would have to download it again after every change. Rejected by the developer, who wanted a sheet that keeps itself up to date.
- **Power Query instead of a web query**: Microsoft's newer way to link a sheet, but its definition is a packed binary part that is hard to write by hand, and we would need a library for it. The web query is a few lines of XML and was tested in Excel 16.

## Consequences

- Renaming or moving the server (including the Tailscale machine or tailnet on staging) stops every downloaded file updating. The last rows stay; staff download the file again.
- C&C's Excel version and security policy must allow web queries. Not yet checked on their computers.
- There are no logins, so anyone who can reach the server can read the list, as with every FW.
