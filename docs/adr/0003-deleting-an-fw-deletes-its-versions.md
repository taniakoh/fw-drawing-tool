# Deleting an FW deletes it for good, with all its versions

Until now nothing in the tool deleted data: every save is a new version, reverting copies an old version forward, and saved versions were never removed. Staff asked for a way to get rid of FWs they don't want (mistakes, test entries, duplicates made by accident). We decided that **Delete removes the FW for good**: the FW row, every saved version and its print records, in one transaction. It is reached from the ⋮ menu on the FW's row in the list and from the Delete FW bin in the open FW's bar, and it asks first, saying plainly that all saved versions go and that it can't be undone ("Delete for good" / "Keep it").

The versioning rule still holds inside an FW: saving never overwrites a version, and reverting never removes one. Versions are only removed by deleting the whole FW.

## Considered options

- **Move to a bin, restorable** (soft delete): keeps the never-delete rule intact and lets a mistake be undone, but adds a "Deleted FWs" view and a second state for every FW that the list, search and print all have to respect. Rejected by the developer for now in favour of a plain delete.
- **No delete**: leaves test entries and accidental duplicates in the list forever.

## Consequences

- A deleted FW can't be brought back from the app. The only way back is a backup of the database file (`%LOCALAPPDATA%\fw-staging\data\fw.db` on staging; the production backup is decided with C&C's server, ADR 0001; the scripts are in `scripts/backup`, see the README).
- There are no logins (everyone can see every FW), so anyone can delete any FW. If that turns out to be a problem, the soft-delete option above is the way to change course, and this ADR should be superseded.
- `DELETE /api/fws/:id` deletes; the demo build's in-browser store does the same.
