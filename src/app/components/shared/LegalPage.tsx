import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link } from "react-router";

type LegalDocument = "privacy" | "terms";

interface LegalSection {
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

const documents: Record<LegalDocument, {
  title: string;
  accent: string;
  summary: string;
  sections: LegalSection[];
}> = {
  privacy: {
    title: "Privacy Policy",
    accent: "Your information, handled with care.",
    summary: "This policy explains how information may be collected, used, and shared when you use the Consultancy CRM and related portals.",
    sections: [
      {
        title: "1. Information we collect",
        paragraphs: ["The information collected depends on how you use the service and the features enabled by your organization. It may include:"],
        bullets: [
          "Account details such as your name, work or personal email address, phone number, role, and login credentials.",
          "CRM records entered by users, including enquiries, student profiles, application progress, communications, appointments, and payment or commission records.",
          "Documents and other content uploaded to the service. Please only upload information you are authorized to provide.",
          "Basic technical and usage information, such as browser or device details, log activity, and pages or features used.",
        ],
      },
      {
        title: "2. How information is used",
        paragraphs: ["Information may be used to provide and operate the CRM, maintain accounts, support student and application workflows, communicate service updates, respond to support requests, protect the service, and improve its functionality. We may also use information where needed to meet legal obligations or resolve disputes."],
      },
      {
        title: "3. Roles and organization-managed data",
        paragraphs: ["If your account is provided by an education consultancy or another organization, that organization may control the records it enters and determine how its users access them. Contact your organization for questions about its use of CRM records. We process those records to provide the service and in accordance with applicable agreements and law."],
      },
      {
        title: "4. Sharing and service providers",
        paragraphs: ["Information may be accessible to authorized users in your organization and to service providers that help operate the CRM, such as hosting, communications, or support providers. Information may also be disclosed when required by law, to protect people or the service, or as part of a business restructuring. We do not sell personal information as a source of revenue."],
      },
      {
        title: "5. Retention and security",
        paragraphs: ["Information is kept for as long as needed to provide the service, meet legitimate operational needs, comply with legal requirements, and resolve disputes. Retention periods may depend on the type of record and instructions from the organization using the CRM. We use reasonable administrative and technical measures to protect information, but no online service can guarantee absolute security."],
      },
      {
        title: "6. Your choices and rights",
        paragraphs: ["Depending on where you live, you may have rights to request access to, correction of, deletion of, or a copy of certain personal information, or to object to or restrict some processing. Requests relating to records controlled by your organization should usually be directed to that organization. We may need to verify your identity and may be unable to fulfill requests where an exception applies."],
      },
      {
        title: "7. Cookies, links, and updates",
        paragraphs: ["The service may use essential storage or similar technologies to keep you signed in, remember preferences, and help protect accounts. Linked third-party services have their own privacy practices. We may update this policy as the service changes; the updated version will be published on this page with a revised date."],
      },
      {
        title: "8. Contact",
        paragraphs: ["For questions about this policy or a privacy request, contact the organization that provided your account or use the support channel made available within the CRM. Please do not send sensitive documents through an unsecured channel."],
      },
    ],
  },
  terms: {
    title: "Terms of Service",
    accent: "Clear terms for a better way to work.",
    summary: "These terms describe the basic rules for accessing and using the Consultancy CRM and its related portals.",
    sections: [
      {
        title: "1. Accepting these terms",
        paragraphs: ["By accessing or using the service, you agree to these terms. If you use the service on behalf of an organization, you confirm that you are authorized to accept these terms for that organization. If you do not agree, do not use the service."],
      },
      {
        title: "2. Accounts and access",
        paragraphs: ["Keep your sign-in details confidential, use your own account, and promptly notify your organization or support channel if you suspect unauthorized access. Organizations are responsible for assigning appropriate roles and managing their users. You are responsible for activity carried out through your account, except where caused by circumstances outside your reasonable control."],
      },
      {
        title: "3. Permitted use",
        paragraphs: ["Use the service only for lawful education consultancy, student support, recruitment, visa coordination, alumni, and related business workflows for which your organization has authority."],
        bullets: [
          "Do not misuse the service, interfere with its operation, or attempt to access accounts, data, or systems without permission.",
          "Do not upload malicious code or use the service to send unlawful, deceptive, or unsolicited communications.",
          "Do not submit information or documents unless you have the right and any required permission to do so.",
          "Follow applicable privacy, education, immigration, consumer, and communications laws when using CRM records.",
        ],
      },
      {
        title: "4. Your content and responsibilities",
        paragraphs: ["You and your organization retain responsibility for the information and materials you submit, including its accuracy, lawfulness, and the permissions needed to use it. You grant the permissions needed for the service to host, process, display, and transmit that content solely to operate and support the service. You are responsible for reviewing records and keeping appropriate copies."],
      },
      {
        title: "5. Service availability and third parties",
        paragraphs: ["We work to keep the service useful and available, but features may change and temporary interruptions may occur for maintenance, security, or circumstances outside our control. The service may connect to third-party products; those products are governed by their own terms and privacy policies. We are not responsible for services we do not control."],
      },
      {
        title: "6. No professional or outcome guarantee",
        paragraphs: ["The CRM is a workflow and record-management tool, not legal, immigration, financial, or educational advice. It does not guarantee admission, visa approval, recruitment results, payments, or any other outcome. Users and organizations must independently verify important information and decisions."],
      },
      {
        title: "7. Suspension and termination",
        paragraphs: ["An organization may change or end your access to its account. Access may also be suspended where reasonably necessary to protect the service or users, address a security risk, comply with law, or respond to a material breach of these terms. Where appropriate, the organization should be given an opportunity to address the issue."],
      },
      {
        title: "8. Disclaimers and liability",
        paragraphs: ["To the extent permitted by law, the service is provided on an “as available” basis without warranties that cannot legally be excluded. Nothing in these terms excludes rights or liability that cannot be excluded under applicable law. To the extent permitted by law, neither party is liable for indirect or consequential loss arising from use of the service. Any additional limits or remedies may be set out in a separate agreement with your organization."],
      },
      {
        title: "9. Changes and contact",
        paragraphs: ["We may update these terms when the service or applicable requirements change. Updates will be published here with a revised date; continued use after they take effect means you accept the updated terms, where permitted by law. For questions, contact the organization that provided your account or use the CRM support channel."],
      },
    ],
  },
};

export function LegalPage({ document }: { document: LegalDocument }) {
  const content = documents[document];

  return (
    <div className="gx-root min-h-screen bg-white text-[var(--ink)] antialiased">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Instrument+Sans:wght@400;500;600;700&display=swap');
        .gx-root {
          --ink: #14213D;
          --ink-soft: #4B5566;
          --paper: #F7F4EE;
          --line: #E4DED3;
          --teal: #0F766E;
          font-family: 'Instrument Sans', system-ui, -apple-system, 'Segoe UI', sans-serif;
        }
        .gx-display {
          font-family: 'Fraunces', Georgia, serif;
          letter-spacing: -0.02em;
        }
        .gx-root :focus-visible {
          outline: 3px solid var(--teal);
          outline-offset: 3px;
          border-radius: 8px;
        }
      `}</style>

      {/* Header */}
      <header className="border-b border-[var(--line)] bg-[var(--paper)] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--ink-soft)] transition hover:text-[var(--ink)]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to home
          </Link>

          <div className="mt-14 max-w-3xl">
            <h1 className="gx-display text-5xl font-medium leading-[1.05] sm:text-6xl">{content.title}</h1>
            <p className="gx-display mt-5 text-2xl text-[var(--teal)]">{content.accent}</p>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-[var(--ink-soft)]">{content.summary}</p>
            <p className="mt-6 text-sm text-[var(--ink-soft)]">Last updated October 4, 2026</p>
          </div>
        </div>
      </header>

      {/* Body */}
      <main className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:px-8">
        <aside className="h-fit lg:sticky lg:top-24">
          <p className="text-sm font-semibold text-[var(--ink)]">On this page</p>
          <nav aria-label="Page sections" className="mt-4 border-l border-[var(--line)]">
            {content.sections.map((section, index) => (
              <a
                key={section.title}
                href={`#section-${index + 1}`}
                className="-ml-px block border-l border-transparent py-2 pl-4 text-sm text-[var(--ink-soft)] transition hover:border-[var(--teal)] hover:text-[var(--ink)]"
              >
                {section.title.replace(/^\d+\.\s*/, "")}
              </a>
            ))}
          </nav>
        </aside>

        <article className="max-w-3xl">
          {content.sections.map((section, index) => (
            <section
              key={section.title}
              id={`section-${index + 1}`}
              className="scroll-mt-24 border-b border-[var(--line)] py-10 first:pt-0 last:border-b-0"
            >
              <h2 className="gx-display text-2xl font-medium">{section.title}</h2>
              <div className="mt-4 space-y-4 text-[17px] leading-8 text-[var(--ink-soft)]">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                {section.bullets && (
                  <ul className="list-disc space-y-2 pl-5 marker:text-[var(--teal)]">
                    {section.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}

          <div className="mt-6 flex flex-col items-start justify-between gap-5 rounded-3xl bg-[var(--ink)] p-8 text-white sm:flex-row sm:items-center">
            <div>
              <p className="gx-display text-2xl font-medium">Ready to get back to work?</p>
              <p className="mt-1 text-sm text-white/75">Your team workspace is just a sign-in away.</p>
            </div>
            <Link
              to="/login"
              className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-white px-6 font-semibold text-[var(--ink)] transition hover:bg-[var(--paper)]"
            >
              Go to login <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </article>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--line)] bg-white px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            <p className="gx-display text-lg font-semibold">Sozo CRM</p>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">
              A product by{" "}
              <a
                href="https://sozoinnovations.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[var(--ink)] underline underline-offset-4 hover:text-[var(--teal)]"
              >
                Sozo Innovations
              </a>
            </p>
          </div>
          <nav aria-label="Legal" className="flex flex-wrap gap-6 text-sm text-[var(--ink-soft)]">
            <Link to="/privacy-policy" className="hover:text-[var(--ink)]">Privacy Policy</Link>
            <Link to="/terms-of-service" className="hover:text-[var(--ink)]">Terms of Service</Link>
          </nav>
        </div>
        <p className="mx-auto mt-8 max-w-6xl text-sm text-[var(--ink-soft)]">
          © {new Date().getFullYear()} Sozo CRM. All rights reserved.
        </p>
      </footer>
    </div>
  );
}