import { Avatar, AvatarFallback, AvatarImage } from "./avatar"
import { cn } from "@/lib/utils"

interface SmartAvatarProps {
    src?: string
    seed: string
    alt?: string
    className?: string
    fallbackStyle?: "shapes" | "bottts-neutral"
}

export function SmartAvatar({ src, seed, alt, className, fallbackStyle = "shapes" }: SmartAvatarProps) {
    const altText = alt ?? seed
    return (
        <Avatar className={cn("h-5 w-5", className)}>
            <AvatarImage src={src} alt={altText} />
            <AvatarFallback>
                <img
                    className="aspect-square size-full rounded-full object-cover"
                    src={`https://api.dicebear.com/7.x/${fallbackStyle}/svg?seed=${seed}`}
                    alt={altText}
                />
            </AvatarFallback>
        </Avatar>
    )
}
