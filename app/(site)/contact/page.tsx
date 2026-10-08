import ContactForm from "@/components/ContactForm";

export const metadata = {
  title: "Contact",
  description: "Get in touch with the Competitive Programming Club at AAST.",
};

export default function ContactPage() {
  return (
    <>
      <section className="bg-indigo text-smoke border-b border-[rgba(242,240,239,0.08)]">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 pt-12 sm:pt-16 pb-10 sm:pb-12">
          <div className="mono-label text-smoke/50 mb-6">CONTACT</div>
          <h1 className="text-[clamp(36px,6vw,72px)] font-black leading-[0.90] tracking-tightest max-w-[14ch]">
            Get in touch<span className="text-coral">.</span>
          </h1>
          <p className="mt-5 text-sm text-smoke/60 leading-relaxed max-w-[48ch]">
            Interested in sponsoring, collaborating, or partnering with CPClub?
            Drop us a message and we&apos;ll get back to you.
          </p>
        </div>
      </section>

      <section className="bg-smoke">
        <div className="mx-auto max-w-[720px] px-4 sm:px-6 py-12 sm:py-20">
          <div className="border border-onyx/10 rounded-[6px] bg-white p-6 sm:p-8 md:p-10">
            <div className="mono-label text-onyx/40 mb-6">SEND A MESSAGE</div>
            <ContactForm />
          </div>
        </div>
      </section>
    </>
  );
}
