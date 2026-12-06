import "@fontsource/open-sans/latin-400.css";
import "@fontsource/stardos-stencil/latin-700.css";
import "@fontsource/eb-garamond/latin-600.css";
import "@fontsource/playfair-display/latin-900.css";
import "@fontsource/inter/latin-400.css";
import "@fontsource/libre-baskerville/latin-400.css";
import "./globals.css";

export const metadata = { title: "WE ARE — Sculptures", description: "A study of sculptural form in light and shadow." };

export default function Layout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
