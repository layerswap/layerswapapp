import { ChangeEvent, useRef, useState } from "react"
import NextImage from "next/image"
import { HugeiconsIcon } from "@hugeicons/react"
import { CloudUploadIcon } from "@hugeicons/core-free-icons"
import { cn } from "@/lib/utils"
import { Button } from "./ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card"
import { Icons } from "./icons"
import { useApiCall } from "@/hooks/useApiCall"
import { ApiResponse } from "@/models/ApiResponse"

interface LogoUploadCardProps {
    title: string
    description: string
    successDescription: string
    upload: (formData: FormData) => Promise<ApiResponse<unknown>>
    hint?: string
    accept?: string
}

export function LogoUploadCard({
    title,
    description,
    successDescription,
    upload,
    hint = "PNG, JPG up to 10MB",
    accept = "image/*",
}: LogoUploadCardProps) {
    const [file, setFile] = useState<File | null>(null)
    const [previewUrl, setPreviewUrl] = useState<string | null>(null)
    const [isDragging, setIsDragging] = useState(false)
    const inputRef = useRef<HTMLInputElement>(null)

    const { execute, loading } = useApiCall(
        async (selected: File) => {
            const formData = new FormData()
            formData.append("formFile", selected)
            return upload(formData)
        },
        {
            onSuccess: () => {
                if (previewUrl) URL.revokeObjectURL(previewUrl)
                setFile(null)
                setPreviewUrl(null)
            },
            successToast: { title: "Successful request", description: successDescription },
        }
    )

    const handleFile = (selected: File | undefined) => {
        if (!selected) return
        if (!selected.type.startsWith("image")) {
            alert("Please select a valid image")
            return
        }
        if (previewUrl) URL.revokeObjectURL(previewUrl)
        setFile(selected)
        setPreviewUrl(URL.createObjectURL(selected))
    }

    const onFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
        handleFile(e.target.files?.[0])
        e.currentTarget.value = ""
    }

    const onRemove = () => {
        if (previewUrl) URL.revokeObjectURL(previewUrl)
        setFile(null)
        setPreviewUrl(null)
    }

    const onUpload = async () => {
        if (!file) return
        await execute(file)
    }

    const onDragOver = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        if (!isDragging) setIsDragging(true)
    }
    const onDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        // Only clear when leaving the dropzone itself, not its children
        if (e.currentTarget.contains(e.relatedTarget as Node)) return
        setIsDragging(false)
    }
    const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault()
        setIsDragging(false)
        handleFile(e.dataTransfer.files?.[0])
    }

    const triggerBrowse = () => inputRef.current?.click()

    return (
        <Card>
            <CardHeader>
                <CardTitle>{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent>
                <div
                    onDragOver={onDragOver}
                    onDragEnter={onDragOver}
                    onDragLeave={onDragLeave}
                    onDrop={onDrop}
                    className={cn(
                        "rounded-3xl border-2 border-dashed border-border bg-muted/30 px-4 py-8 sm:px-6 sm:py-10 transition-colors",
                        isDragging && "border-primary bg-primary/5",
                        previewUrl && "border-solid bg-transparent"
                    )}
                >
                    <input
                        ref={inputRef}
                        type="file"
                        accept={accept}
                        className="sr-only"
                        onChange={onFileInputChange}
                    />
                    {previewUrl && file ? (
                        <div className="flex flex-col items-center gap-4 text-center">
                            <div className="size-24 overflow-hidden rounded-2xl ring-1 ring-border">
                                <NextImage
                                    alt="upload preview"
                                    src={previewUrl}
                                    width={96}
                                    height={96}
                                    className="size-full object-cover"
                                />
                            </div>
                            <p className="text-sm font-medium break-all max-w-full sm:max-w-xs">{file.name}</p>
                            <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
                                <Button variant="secondary" onClick={onRemove} disabled={loading} className="w-full sm:w-auto">
                                    Remove
                                </Button>
                                <Button onClick={onUpload} disabled={loading} className="w-full sm:w-auto">
                                    {loading && <Icons.spinner className="animate-spin" />}
                                    Upload
                                </Button>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center gap-4 text-center">
                            <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
                                <HugeiconsIcon
                                    icon={CloudUploadIcon}
                                    className="size-6 text-foreground"
                                />
                            </div>
                            <div className="space-y-1">
                                <p className="text-lg font-semibold">Upload files</p>
                                <p className="text-sm text-muted-foreground">
                                    {isDragging ? "Drop the file to upload" : hint}
                                </p>
                            </div>
                            <Button onClick={triggerBrowse} type="button">
                                Browse Files
                            </Button>
                        </div>
                    )}
                </div>
            </CardContent>
        </Card>
    )
}
