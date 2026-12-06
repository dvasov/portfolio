"use client";

import { useRef, useState } from "react";
import { useGalleryMotion } from "./useGalleryMotion";
import { useSectionScroll } from "./useSectionScroll";
import Image from "next/image";

const views = [
  { name: "Full sculpture", tone: "#ffffff" },
  { name: "Amber light", tone: "#ffc18a" },
  { name: "Cool light", tone: "#b6d7ff" },
];
const sections = {
  Stories: "Follow the light from the raised arm to the figures below. Each closer view reveals a different gesture in the same sculpture.",
  Artists: "The artist is unidentified in the supplied reference.",
  Collection: "View the full sculpture in three lighting treatments.",
  About: "WE ARE is a digital sculpture study exploring form, light and shadow.",
};

function Composition({ backdrop = false, index, select, open }) {
  const view = views[index];
  return <div className={backdrop ? "card ghost" : "card foreground"} inert={backdrop} aria-hidden={backdrop || undefined}>
    <header className="absolute inset-x-0">
      <span className="logo">LOGOPNG</span>
      <nav aria-label="Gallery" className="flex items-center justify-between">
        {Object.keys(sections).map(name => <button key={name} onClick={() => open(name)}>{name}</button>)}
      </nav>
    </header>
    <h1><span className="we">WE</span>{" "}<span className="are">ARE</span></h1>
    <span className="label">SCULPTURES</span>
    <span className="line upper" /><span className="line lower" />
    <div className="arch overflow-hidden" style={{"--light":view.tone}}>
      <div className="zoom size-full">
        <Image unoptimized loading="eager" src="/sculpture.jpg" alt="Intertwined sculpted figures illuminated against darkness" width={220} height={318}
          className="art size-full object-contain" />
      </div>
    </div>
    <p className="copy">Lorem Ipsum is simply dummy text of the printing and typesetting industry. Lorem Ipsum has been the industry's standard dummy text ever since the 1500s, when an unknown printer took</p>
    <button className="next grid place-items-center rounded-full transition-colors" onClick={() => select((index+1)%views.length)}>NEXT IMAGE</button>
    <span className="sr-only" aria-live="polite">{view.name}</span>
  </div>;
}

function Gallery({ noir = false }) {
  const [index, select] = useState(0);
  const titleId = noir ? "noir-title" : "amber-title";
  const [section, setSection] = useState("About");
  const dialog = useRef(null);
  const stage = useRef(null);
  useGalleryMotion(stage, dialog);
  function open(name) {
    setSection(name);
    dialog.current.showModal();
  }
  return <section className={noir ? "gallery noir" : "gallery"} aria-label={noir ? "Editorial Noir" : "Sculptures"}>
    <div className="stage relative" ref={stage}>
      <div className="back-plane"><Composition backdrop index={index} /></div>
      <div className="front-plane"><Composition {...{index,select,open}} /></div>
    </div>
    <dialog ref={dialog} aria-labelledby={titleId} className="m-auto w-96 max-w-[90vw] rounded-2xl border-2 p-8 text-white backdrop:bg-black/50" onClick={e=>{if(e.target===dialog.current) dialog.current.close()}}>
      <article>
        <form method="dialog" className="float-right"><button aria-label="Close" className="px-2 text-2xl">×</button></form>
        <h2 id={titleId} className="mb-4 text-3xl">{section}</h2>
        <p>{sections[section]}</p>
        {section==="Collection" && views.map((v,i)=><button key={v.name} className="mt-4 block underline" onClick={()=>{select(i);dialog.current.close()}}>{v.name}</button>)}
      </article>
    </dialog>
  </section>;
}

export default function Home() {
  const gallery = useRef(null);
  useSectionScroll(gallery);
  return <main ref={gallery}><Gallery /><Gallery noir /></main>;
}
