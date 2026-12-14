import { router } from '@inertiajs/react';
import { Folder, FolderPlus, FolderUp, Loader2, Trash2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { notifyMascot } from '@/lib/mascot';

interface UploadFolderModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentFolderId?: number | null;
    currentFolderName?: string | null;
    currentProjectId?: number | null;
}

interface QueuedFile {
    file: File;
    relativePath: string;
}

interface QueuedFolderBatch {
    rootName: string;
    files: QueuedFile[];
    folderPaths: string[];
}

interface FileSystemEntryLike {
    isFile: boolean;
    isDirectory: boolean;
    name: string;
    fullPath?: string;
    file?: (success: (file: File) => void, error?: (err: unknown) => void) => void;
    createReader?: () => {
        readEntries: (success: (entries: FileSystemEntryLike[]) => void, error?: (err: unknown) => void) => void;
    };
}

function readAllDirectoryEntries(entry: FileSystemEntryLike): Promise<FileSystemEntryLike[]> {
    return new Promise((resolve) => {
        const reader = entry.createReader?.();
        if (!reader) {
            resolve([]);
            return;
        }

        const allEntries: FileSystemEntryLike[] = [];
        const readBatch = () => {
            reader.readEntries(
                (batch) => {
                    if (batch.length === 0) {
                        resolve(allEntries);
                    } else {
                        allEntries.push(...batch);
                        readBatch();
                    }
                },
                () => resolve(allEntries)
            );
        };
        readBatch();
    });
}

function readFileFromEntry(entry: FileSystemEntryLike): Promise<File | null> {
    return new Promise((resolve) => {
        if (!entry.file) {
            resolve(null);
            return;
        }
        entry.file(
            (file) => resolve(file),
            () => resolve(null)
        );
    });
}

async function traverseEntry(
    entry: FileSystemEntryLike,
    parentPath: string,
    filesOut: QueuedFile[],
    folderPathsOut: string[]
): Promise<void> {
    const currentPath = parentPath ? `${parentPath}/${entry.name}` : entry.name;

    if (entry.isDirectory) {
        folderPathsOut.push(currentPath);
        const children = await readAllDirectoryEntries(entry);
        for (const child of children) {
            await traverseEntry(child, currentPath, filesOut, folderPathsOut);
        }
    } else if (entry.isFile) {
        const file = await readFileFromEntry(entry);
        if (file) {
            filesOut.push({ file, relativePath: currentPath });
        }
    }
}

export default function UploadFolderModal({
    isOpen,
    onClose,
    currentFolderId,
    currentFolderName,
    currentProjectId,
}: UploadFolderModalProps) {
    const [batches, setBatches] = useState<QueuedFolderBatch[]>([]);
    const [isDragging, setIsDragging] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadStatus, setUploadStatus] = useState('');
    const folderInputRef = useRef<HTMLInputElement>(null);

    const mergeBatches = (incoming: QueuedFolderBatch[]) => {
        if (incoming.length === 0) return;

        setBatches((prev) => {
            const next = [...prev];
            incoming.forEach((batch) => {
                const existingIdx = next.findIndex((b) => b.rootName === batch.rootName);
                if (existingIdx >= 0) {
                    next[existingIdx] = batch;
                } else {
                    next.push(batch);
                }
            });
            return next;
        });
    };

    const handleFolderInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const fileList = e.target.files;
        if (!fileList || fileList.length === 0) {
            e.target.value = '';
            return;
        }

        const grouped = new Map<string, { files: QueuedFile[]; folderPaths: Set<string> }>();

        Array.from(fileList).forEach((file) => {
            const relPath = (file.webkitRelativePath || file.name).replace(/\\/g, '/');
            const parts = relPath.split('/').filter(Boolean);
            const rootName = parts.length > 1 ? parts[0] : 'Uploaded Folder';

            if (!grouped.has(rootName)) {
                grouped.set(rootName, { files: [], folderPaths: new Set([rootName]) });
            }

            const group = grouped.get(rootName)!;
            group.files.push({ file, relativePath: relPath });

            // Register every parent folder & subfolder path
            let acc = '';
            for (let i = 0; i < parts.length - 1; i++) {
                acc = acc ? `${acc}/${parts[i]}` : parts[i];
                group.folderPaths.add(acc);
            }
        });

        const incoming: QueuedFolderBatch[] = Array.from(grouped.entries()).map(([rootName, data]) => ({
            rootName,
            files: data.files,
            folderPaths: Array.from(data.folderPaths),
        }));

        mergeBatches(incoming);
        e.target.value = '';
    };

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        setIsDragging(false);

        const items = e.dataTransfer.items;
        if (!items || items.length === 0) {
            return;
        }

        const entries: FileSystemEntryLike[] = [];
        for (let i = 0; i < items.length; i++) {
            const entry = (items[i] as DataTransferItem & {
                webkitGetAsEntry?: () => FileSystemEntryLike | null;
            }).webkitGetAsEntry?.();
            if (entry) {
                entries.push(entry);
            }
        }

        const incoming: QueuedFolderBatch[] = [];
        const looseFiles: QueuedFile[] = [];

        for (const entry of entries) {
            if (entry.isDirectory) {
                const filesOut: QueuedFile[] = [];
                const folderPathsOut: string[] = [];
                await traverseEntry(entry, '', filesOut, folderPathsOut);
                incoming.push({
                    rootName: entry.name,
                    files: filesOut,
                    folderPaths: folderPathsOut,
                });
            } else if (entry.isFile) {
                const file = await readFileFromEntry(entry);
                if (file) {
                    looseFiles.push({ file, relativePath: file.name });
                }
            }
        }

        if (looseFiles.length > 0 && incoming.length === 0) {
            toast.info('Tip: Drag folders (including subfolders) here, or use "Add Folder".');
        }

        if (incoming.length > 0) {
            mergeBatches(incoming);
        }
    };

    const removeBatch = (rootName: string) => {
        setBatches((prev) => prev.filter((b) => b.rootName !== rootName));
    };

    const totalFiles = batches.reduce((sum, b) => sum + b.files.length, 0);
    const totalFolders = batches.reduce((sum, b) => sum + b.folderPaths.length, 0);

    const postUploadBatch = (formData: FormData): Promise<{ error?: string; success?: string }> => {
        return new Promise((resolve, reject) => {
            router.post('/files/upload', formData, {
                preserveScroll: true,
                preserveState: true,
                onSuccess: (page) => {
                    const flash = (page.props as any).flash as { success?: string; error?: string } | undefined;
                    if (flash?.error) {
                        resolve({ error: flash.error });
                        return;
                    }
                    resolve({ success: flash?.success });
                },
                onError: (errors) => {
                    const firstError = Object.values(errors)[0] as string;
                    reject(new Error(firstError || 'Folder upload failed.'));
                },
            });
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (batches.length === 0) {
            toast.error('Please add or drop at least one folder to upload.');
            return;
        }

        setIsUploading(true);

        try {
            // Step 1: Create all folders & nested subfolders (including empty subfolders)
            const allFolderPaths = batches.flatMap((b) => b.folderPaths);
            if (allFolderPaths.length > 0) {
                setUploadStatus(`Creating ${allFolderPaths.length} folder(s)...`);
                const folderForm = new FormData();
                allFolderPaths.forEach((folderPath) => {
                    folderForm.append('empty_folders[]', folderPath);
                });
                if (currentFolderId) {
                    folderForm.append('folder_id', currentFolderId.toString());
                }
                if (currentProjectId) {
                    folderForm.append('project_id', currentProjectId.toString());
                }

                const folderRes = await postUploadBatch(folderForm);
                if (folderRes.error) {
                    toast.error(folderRes.error);
                    setIsUploading(false);
                    setUploadStatus('');
                    return;
                }
            }

            // Step 2: Upload all files in safe chunks (max 10 files or ~20 MB per request)
            // so PHP's max_file_uploads / post_max_size never drops subfolder files or large .trx files
            const allFiles = batches.flatMap((b) => b.files);
            const fileChunks: QueuedFile[][] = [];
            let currentChunk: QueuedFile[] = [];
            let currentBytes = 0;
            const MAX_FILES_PER_CHUNK = 10;
            const MAX_BYTES_PER_CHUNK = 20 * 1024 * 1024; // 20 MB

            for (const item of allFiles) {
                const wouldExceedFiles = currentChunk.length >= MAX_FILES_PER_CHUNK;
                const wouldExceedBytes = currentChunk.length > 0 && currentBytes + item.file.size > MAX_BYTES_PER_CHUNK;

                if (wouldExceedFiles || wouldExceedBytes) {
                    fileChunks.push(currentChunk);
                    currentChunk = [];
                    currentBytes = 0;
                }

                currentChunk.push(item);
                currentBytes += item.file.size;
            }
            if (currentChunk.length > 0) {
                fileChunks.push(currentChunk);
            }

            for (let i = 0; i < fileChunks.length; i++) {
                const chunk = fileChunks[i];
                setUploadStatus(`Uploading files (batch ${i + 1} of ${fileChunks.length})...`);

                const chunkForm = new FormData();
                chunk.forEach(({ file, relativePath }) => {
                    chunkForm.append('files[]', file);
                    chunkForm.append('relative_paths[]', relativePath);
                });
                if (currentFolderId) {
                    chunkForm.append('folder_id', currentFolderId.toString());
                }
                if (currentProjectId) {
                    chunkForm.append('project_id', currentProjectId.toString());
                }

                const res = await postUploadBatch(chunkForm);
                if (res.error) {
                    toast.error(res.error);
                    setIsUploading(false);
                    setUploadStatus('');
                    return;
                }
            }

            notifyMascot({
                variant: 'success',
                title: batches.length === 1 ? 'Folder uploaded!' : 'Folders uploaded!',
                message: `Uploaded ${batches.length} folder(s) (${totalFolders} total folders, ${totalFiles} files)${currentFolderName ? ` into ${currentFolderName}` : ''}.`,
            });
            setBatches([]);
            setIsUploading(false);
            setUploadStatus('');
            router.reload({ only: ['folders', 'files'] });
            onClose();
        } catch (err) {
            setIsUploading(false);
            setUploadStatus('');
            toast.error(err instanceof Error ? err.message : 'Folder upload failed.');
        }
    };

    const handleClose = () => {
        if (isUploading) return;
        setBatches([]);
        onClose();
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
            <DialogContent className="sm:max-w-xl">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                        <FolderUp className="size-5 text-emerald-600" />
                        <span>Upload Folder(s)</span>
                    </DialogTitle>
                    <DialogDescription className="flex items-center gap-1.5 pt-1">
                        <Folder className="size-3.5 text-emerald-600 shrink-0" />
                        <span>
                            Destination:{' '}
                            <strong className="text-foreground">
                                {currentFolderName || 'My Files (Root)'}
                            </strong>
                        </span>
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 py-1">
                    {/* Drop Zone for Multiple Folders */}
                    <div
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={handleDrop}
                        className={`flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-xl transition-colors text-center ${
                            isDragging
                                ? 'border-emerald-600 bg-emerald-500/10'
                                : 'border-border bg-muted/30 hover:bg-muted/50'
                        }`}
                    >
                        <FolderUp className="size-10 text-emerald-600 mb-2" />
                        <p className="text-sm font-semibold text-foreground">
                            Drag &amp; drop multiple folders here
                        </p>
                        <p className="text-xs text-muted-foreground mt-1 max-w-md">
                            All nested subfolders (including empty subfolders) and files inside will be uploaded automatically.
                        </p>

                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => folderInputRef.current?.click()}
                            className="mt-3 gap-1.5 border-emerald-600/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                        >
                            <FolderPlus className="size-4 text-emerald-600" />
                            <span>{batches.length === 0 ? 'Select Folder' : '+ Add Another Folder'}</span>
                        </Button>

                        <input
                            ref={folderInputRef}
                            type="file"
                            multiple
                            {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
                            onChange={handleFolderInputChange}
                            className="hidden"
                        />
                    </div>

                    {/* Queued Folders List */}
                    {batches.length > 0 && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-foreground">
                                    Queued Folders ({batches.length}) — {totalFolders} folder(s), {totalFiles} file(s)
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setBatches([])}
                                    className="text-muted-foreground hover:text-rose-600 font-medium inline-flex items-center gap-1"
                                >
                                    <Trash2 className="size-3" />
                                    <span>Clear All</span>
                                </button>
                            </div>

                            <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                                {batches.map((batch) => {
                                    const subfolderCount = Math.max(0, batch.folderPaths.length - 1);
                                    return (
                                        <div
                                            key={batch.rootName}
                                            className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs"
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <Folder className="size-4 text-emerald-600 shrink-0 fill-emerald-600/20" />
                                                <div className="min-w-0">
                                                    <p className="font-semibold text-foreground truncate">
                                                        {batch.rootName}
                                                    </p>
                                                    <p className="text-[11px] text-muted-foreground">
                                                        {subfolderCount > 0
                                                            ? `${subfolderCount} subfolder${subfolderCount === 1 ? '' : 's'} • `
                                                            : ''}
                                                        {batch.files.length} file{batch.files.length === 1 ? '' : 's'}
                                                    </p>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => removeBatch(batch.rootName)}
                                                className="p-1 rounded text-muted-foreground hover:text-rose-600 hover:bg-rose-500/10 shrink-0"
                                                title="Remove folder from queue"
                                            >
                                                <X className="size-3.5" />
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={handleClose} disabled={isUploading}>
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={isUploading || batches.length === 0}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                        >
                            {isUploading ? (
                                <>
                                    <Loader2 className="size-4 animate-spin" />
                                    <span>{uploadStatus || 'Uploading...'}</span>
                                </>
                            ) : (
                                <>
                                    <FolderUp className="size-4" />
                                    <span>
                                        Upload {batches.length > 0 ? `${batches.length} Folder${batches.length === 1 ? '' : 's'}` : 'Folder'}
                                    </span>
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
