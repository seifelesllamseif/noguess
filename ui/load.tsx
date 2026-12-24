"use client";
import dynamic from "next/dynamic";

/** All of it is for the browser: it reads what the person chose there before it draws anything. */
export const App = dynamic(() => import("@/ui/app"), { ssr: false });
