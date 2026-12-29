import React from "react";
import { createRoot } from "react-dom/client";
import App from "../src/app/page";
import { Toaster, SonnerToaster } from "../src/components/ui/toaster";
import "@fontsource/geist/latin.css";
import "@fontsource/geist-mono/latin.css";
import "../src/app/globals.css";
import "./fonts.css";
createRoot(document.getElementById("root")!).render(
  <>
    <App />
    <Toaster />
    <SonnerToaster position="top-center" richColors />
  </>,
);
