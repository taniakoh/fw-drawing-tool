# Settings for backup.ps1 and restore.ps1.
# Copy this file to settings.psd1 (same folder) and change the paths. Keep the quotes.
@{
    # The app's database: the same file as the app's DB_FILE setting.
    DbFile       = 'C:\CHANGE-ME\data\fw.db'

    # Where the copies go: a second disk or a NAS, not the disk the database is on.
    # The folder must exist. For a NAS, write \\server\share\folder, not a drive letter.
    BackupFolder = 'D:\CHANGE-ME\fw-backups'

    # How many copies to keep. Older ones are deleted after each good backup.
    Keep         = 30

    # Every run adds a line here, good or bad.
    LogFile      = 'C:\CHANGE-ME\logs\backup.log'

    # Node.js. Write the full path to node.exe if the backup says it can't find node.
    NodeExe      = 'node'
}
