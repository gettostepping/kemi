"use client";

import { useEffect, useState, FormEvent, useRef } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Search, Bell, User } from "lucide-react";
import clsx from "clsx";
import { motion } from "framer-motion";

export default function Navbar() {
    const [isScrolled, setIsScrolled] = useState(false);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const router = useRouter();
    const pathname = usePathname();
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const handleScroll = () => {
            if (window.scrollY > 0) {
                setIsScrolled(true);
            } else {
                setIsScrolled(false);
            }
        };

        window.addEventListener("scroll", handleScroll);
        return () => window.removeEventListener("scroll", handleScroll);
    }, []);

    const handleSearch = (e: FormEvent) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            const type = pathname?.startsWith("/anime") ? "anime" : "movies";
            router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}&type=${type}`);
            setIsSearchOpen(false);
            setSearchQuery("");
        }
    };

    if (pathname?.startsWith("/watch") || pathname?.startsWith("/anime/watch")) {
        return null;
    }

    return (
        <nav
            className={clsx(
                "fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-4 py-4 md:px-12 transition-colors duration-300",
                {
                    "bg-black shadow-md": isScrolled,
                    "bg-gradient-to-b from-black/80 to-transparent": !isScrolled,
                }
            )}
        >
            <div className="flex items-center gap-8">
                <Link
                    href="/"
                    className="text-3xl font-black tracking-tighter text-[#7DA5FF] uppercase hover:text-[#5c8fff] transition-colors"
                >
                    KEMI
                </Link>
                <div className="hidden md:flex items-center gap-5 text-sm font-medium text-gray-300">
                    <Link href="/" className={clsx("transition-colors hover:text-white", pathname === "/" && "text-[#7DA5FF] font-black")}>
                        Home
                    </Link>
                    <Link href="/tv" className={clsx("transition-colors hover:text-white", pathname === "/tv" && "text-[#7DA5FF] font-black")}>
                        TV Shows
                    </Link>
                    <Link href="/movies" className={clsx("transition-colors hover:text-white", pathname === "/movies" && "text-[#7DA5FF] font-black")}>
                        Movies
                    </Link>
                    <Link href="/anime" className={clsx("transition-colors hover:text-white", pathname === "/anime" && "text-[#7DA5FF] font-black")}>
                        Anime
                    </Link>
                </div>
            </div>

            <div className="flex items-center gap-6 text-white">
                <div className="flex items-center relative h-9">
                    <motion.div
                        initial={false}
                        animate={{
                            width: isSearchOpen ? 260 : 36,
                            backgroundColor: isSearchOpen ? "rgba(0, 0, 0, 0.7)" : "transparent",
                            borderColor: isSearchOpen ? "rgba(255, 255, 255, 0.3)" : "rgba(255, 255, 255, 0)",
                        }}
                        transition={{ duration: 0.3, ease: "easeInOut" }}
                        className={clsx(
                            "flex items-center rounded-full h-full overflow-hidden absolute right-0 top-0",
                            isSearchOpen ? "border backdrop-blur-md" : "border"
                        )}
                    >
                        <button
                            onClick={() => {
                                if (!isSearchOpen) {
                                    setIsSearchOpen(true);
                                    setTimeout(() => inputRef.current?.focus(), 100);
                                } else if (searchQuery) {
                                    handleSearch(new Event('submit') as any);
                                } else {
                                    setIsSearchOpen(false);
                                }
                            }}
                            className={clsx(
                                "flex items-center justify-center shrink-0 w-9 h-9 transition-colors",
                                isSearchOpen ? "text-white" : "text-white hover:text-gray-300"
                            )}
                        >
                            <Search className="w-5 h-5" />
                        </button>

                        <form onSubmit={handleSearch} className="flex-1 h-full mr-3">
                            <input
                                ref={inputRef}
                                type="text"
                                placeholder="Titles, people, genres"
                                className={clsx(
                                    "bg-transparent text-sm text-white focus:outline-none w-full h-full placeholder:text-gray-400 transition-opacity duration-300",
                                    isSearchOpen ? "opacity-100" : "opacity-0"
                                )}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onBlur={() => { if (!searchQuery) setIsSearchOpen(false) }}
                                tabIndex={isSearchOpen ? 0 : -1}
                            />
                        </form>
                    </motion.div>
                </div>

                <button className="hover:text-gray-300 transition-colors">
                    <Bell className="w-5 h-5" />
                </button>
                <button className="flex items-center gap-2 hover:text-gray-300 transition-colors">
                    <div className="w-8 h-8 rounded bg-gray-800 flex items-center justify-center overflow-hidden border border-gray-700">
                        <User className="w-5 h-5 text-gray-400" />
                    </div>
                </button>
            </div>
        </nav>
    );
}
