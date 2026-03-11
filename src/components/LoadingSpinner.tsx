"use client";

import { motion } from "framer-motion";

export default function LoadingSpinner({ fullScreen = true, message = "Loading..." }: { fullScreen?: boolean, message?: string }) {
    return (
        <div className={`flex flex-col items-center justify-center ${fullScreen ? "fixed inset-0 z-50 bg-[#0a0a0a]" : "w-full h-full min-h-[300px] p-12"}`}>
            <div className="relative flex items-center justify-center">
                {/* Outer glowing ring */}
                <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 2, ease: "linear" }}
                    className="absolute w-20 h-20 border-2 border-transparent border-t-[#7DA5FF]/30 border-b-[#7DA5FF]/30 rounded-full"
                />
                {/* Inner fast spinning ring */}
                <motion.div
                    animate={{ rotate: -360 }}
                    transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                    className="w-12 h-12 border-4 border-gray-800 border-t-[#7DA5FF] rounded-full shadow-[0_0_15px_rgba(125,165,255,0.4)]"
                />
            </div>
            {message && (
                <p className="mt-8 text-[#7DA5FF] font-semibold tracking-widest uppercase text-xs animate-pulse">
                    {message}
                </p>
            )}
        </div>
    );
}
