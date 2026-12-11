import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { getSeoMetadata, buildPageMetadata } from "@/services/seo";

export async function generateMetadata(): Promise<Metadata> {
  const seo = await getSeoMetadata("/privacy-policy");
  return buildPageMetadata({
    ...seo,
    title: "Privacy Policy | Timex Ceramic",
    description:
      seo.description ||
      "Read the Privacy Policy of Timex Ceramic explaining how we collect, use, store, share, and protect personal and business information.",
    canonicalUrl: seo.canonicalUrl || "https://www.timexceramic.com/privacy-policy",
  });
}

export default function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-[#F7F5F0] text-[#333333] pt-28 pb-20 px-4 sm:px-6 md:px-10 selection:bg-[#C95745] selection:text-white">
      <div className="max-w-4xl mx-auto space-y-8 bg-[#FCFBF8] border border-[#EDEAE4] rounded-[2px] p-6 sm:p-8 md:p-14 shadow-xs">
        {/* Navigation Breadcrumb */}
        <Link
          href="/"
          className="inline-flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-[#C95745] hover:text-[#101B38] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Home</span>
        </Link>

        {/* Page Header */}
        <div className="space-y-3 pb-6 border-b border-[#EDEAE4]">
          <div className="flex items-center space-x-3">
            <span className="w-8 h-[1px] bg-[#C95745]"></span>
            <span className="text-xs font-semibold uppercase tracking-widest text-[#C95745] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Legal Information</span>
            </span>
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-normal text-[#101B38] tracking-tight">
            Privacy Policy
          </h1>
        </div>

        {/* Privacy Policy Sections */}
        <div className="space-y-8 text-sm sm:text-base text-[#333333] leading-relaxed">
          {/* 1. Introduction */}
          <section className="space-y-3">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              1. Introduction
            </h2>
            <p>
              Welcome to Timex Ceramic (&quot;we&quot;, &quot;our&quot;, &quot;us&quot;). We respect your privacy and are committed to protecting the personal and business information you share with us through our website,{" "}
              <a
                href="https://www.timexceramic.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#C95745] hover:text-[#101B38] underline break-all transition-colors"
              >
                https://www.timexceramic.com/
              </a>
              .
            </p>
            <p>
              This Privacy Policy explains how we collect, use, store, process and protect your information when you visit our website, submit an enquiry, request product information, schedule a showroom visit, communicate with our team or engage with us for business and project-related requirements.
            </p>
            <p>
              Our website and services are intended for individuals and businesses, including homeowners, architects, interior designers, builders, developers, contractors, dealers, distributors, hospitality businesses and other commercial customers.
            </p>
            <p>
              By accessing our website or submitting your information, you acknowledge that you have read and understood this Privacy Policy.
            </p>
          </section>

          {/* 2. Information We Collect */}
          <section className="space-y-4 pt-6 border-t border-[#EDEAE4]">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              2. Information We Collect
            </h2>
            <p>
              We may collect the following categories of information depending on how you interact with us.
            </p>

            <div className="space-y-2">
              <h3 className="font-serif text-lg font-semibold text-[#101B38]">
                A. Personal Information
              </h3>
              <ul className="list-disc pl-6 space-y-1.5">
                <li>Full name</li>
                <li>Business or company name</li>
                <li>Email address</li>
                <li>Contact number</li>
                <li>WhatsApp number</li>
                <li>City, state and country</li>
                <li>Business address, where applicable</li>
                <li>Designation or professional role</li>
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="font-serif text-lg font-semibold text-[#101B38]">
                B. Business and Project Information
              </h3>
              <p>
                When you submit a business or project enquiry, we may collect:
              </p>
              <ul className="list-disc pl-6 space-y-1.5">
                <li>Company or organisation details</li>
                <li>Type of business or industry</li>
                <li>Project name and location</li>
                <li>Project type, such as residential, commercial, hospitality or institutional</li>
                <li>Tile requirements, preferred designs, sizes and applications</li>
                <li>Estimated quantity or project area</li>
                <li>Expected purchase or project timeline</li>
                <li>Dealer, distributor or bulk purchase requirements</li>
                <li>Other information voluntarily shared through enquiry forms or communications</li>
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="font-serif text-lg font-semibold text-[#101B38]">
                C. Technical and Website Information
              </h3>
              <p>
                When you browse our website, certain technical information may be collected automatically, including:
              </p>
              <ul className="list-disc pl-6 space-y-1.5">
                <li>IP address</li>
                <li>Browser type and version</li>
                <li>Device and operating system information</li>
                <li>Website pages visited</li>
                <li>Date, time and duration of visits</li>
                <li>Referring website or source</li>
                <li>Cookies and similar tracking technologies</li>
                <li>Website usage and interaction data</li>
              </ul>
            </div>

            <div className="space-y-2">
              <h3 className="font-serif text-lg font-semibold text-[#101B38]">
                D. Communication Information
              </h3>
              <p>
                We may retain information relating to your communications with us through:
              </p>
              <ul className="list-disc pl-6 space-y-1.5">
                <li>Website enquiry forms</li>
                <li>Email</li>
                <li>Telephone calls</li>
                <li>WhatsApp</li>
                <li>Showroom appointment requests</li>
                <li>Social media platforms</li>
                <li>Other business communication channels</li>
              </ul>
            </div>
          </section>

          {/* 3. How We Use Your Information */}
          <section className="space-y-3 pt-6 border-t border-[#EDEAE4]">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              3. How We Use Your Information
            </h2>
            <p>
              We use the collected information for legitimate business and operational purposes, including:
            </p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>Responding to product, pricing and general business enquiries.</li>
              <li>Providing information about our ceramic and porcelain tile collections.</li>
              <li>Understanding your residential, commercial or hospitality project requirements.</li>
              <li>Preparing quotations, product recommendations and project proposals.</li>
              <li>Coordinating showroom appointments and consultations.</li>
              <li>Managing dealer, distributor, architect and business partnership enquiries.</li>
              <li>Communicating product availability, specifications and other relevant information.</li>
              <li>Providing customer support and responding to feedback.</li>
              <li>Improving website functionality, user experience and content.</li>
              <li>Analysing website traffic, marketing performance and visitor behaviour.</li>
              <li>Sending business updates, product announcements and promotional communications where permitted by applicable law and your preferences.</li>
              <li>Maintaining business records and complying with applicable legal obligations.</li>
            </ul>
          </section>

          {/* 4. B2B Enquiries and Business Communications */}
          <section className="space-y-3 pt-6 border-t border-[#EDEAE4]">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              4. B2B Enquiries and Business Communications
            </h2>
            <p>
              Timex Ceramic works with various business customers and professionals, including architects, interior designers, builders, developers, contractors, dealers, distributors, hospitality businesses and commercial project owners.
            </p>
            <p>
              Information submitted through B2B enquiry forms may be used to:
            </p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>Understand project specifications and tile requirements.</li>
              <li>Respond to bulk purchase and supply enquiries.</li>
              <li>Share relevant product catalogues and collection details.</li>
              <li>Coordinate project consultations and showroom visits.</li>
              <li>Facilitate business discussions and potential commercial relationships.</li>
              <li>Provide quotations and relevant business information.</li>
            </ul>
            <p>
              We use such information only for relevant business communication and operational purposes, subject to applicable laws.
            </p>
          </section>

          {/* 5. Cookies and Tracking Technologies */}
          <section className="space-y-3 pt-6 border-t border-[#EDEAE4]">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              5. Cookies and Tracking Technologies
            </h2>
            <p>
              Our website may use cookies, pixels, analytics tools and similar technologies to improve website performance and understand visitor interactions.
            </p>
            <p>These technologies may help us:</p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>Remember website preferences.</li>
              <li>Understand visitor navigation and website usage.</li>
              <li>Measure website traffic and performance.</li>
              <li>Evaluate marketing and advertising campaigns.</li>
              <li>Improve website content and user experience.</li>
            </ul>
            <p>
              We may use third-party tools such as Google Analytics, Google Ads and other advertising or analytics platforms, where implemented.
            </p>
            <p>
              You can manage or disable cookies through your browser settings. Please note that disabling certain cookies may affect website functionality.
            </p>
            <p>
              Where required by applicable law, we will seek consent before using non-essential cookies or tracking technologies.
            </p>
          </section>

          {/* 6. Sharing of Information */}
          <section className="space-y-3 pt-6 border-t border-[#EDEAE4]">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              6. Sharing of Information
            </h2>
            <p>
              Timex Ceramic does not sell your personal information to third parties.
            </p>
            <p>
              We may share relevant information with trusted third parties when necessary for legitimate business, operational or legal purposes, including:
            </p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>
                <strong className="font-semibold text-[#101B38]">Website and hosting providers:</strong> For website operation, maintenance and security.
              </li>
              <li>
                <strong className="font-semibold text-[#101B38]">Analytics and advertising partners:</strong> To measure website performance and marketing campaigns.
              </li>
              <li>
                <strong className="font-semibold text-[#101B38]">Communication service providers:</strong> To facilitate email, telephone and messaging communications.
              </li>
              <li>
                <strong className="font-semibold text-[#101B38]">Business and operational partners:</strong> Where required to respond to your specific product or project enquiry.
              </li>
              <li>
                <strong className="font-semibold text-[#101B38]">Professional advisers:</strong> Such as legal, accounting and compliance professionals.
              </li>
              <li>
                <strong className="font-semibold text-[#101B38]">Government and regulatory authorities:</strong> Where disclosure is required by law, regulation or a valid legal process.
              </li>
            </ul>
            <p>
              Such parties may process information on our behalf or in accordance with their own applicable privacy policies and contractual obligations.
            </p>
            <p>
              We take reasonable steps to ensure that information is shared only to the extent necessary for the relevant purpose.
            </p>
          </section>

          {/* 7. Data Storage and Security */}
          <section className="space-y-3 pt-6 border-t border-[#EDEAE4]">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              7. Data Storage and Security
            </h2>
            <p>
              We take reasonable technical and organisational measures to protect the information shared with us against unauthorised access, alteration, disclosure, loss or misuse.
            </p>
            <p>These measures may include:</p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>Secure website hosting and infrastructure.</li>
              <li>Access controls and restricted data access.</li>
              <li>Security monitoring and maintenance.</li>
              <li>Appropriate administrative safeguards.</li>
              <li>Use of trusted service providers.</li>
            </ul>
            <p>
              However, no method of electronic transmission or storage is completely secure. Therefore, while we make reasonable efforts to protect your information, we cannot guarantee absolute security.
            </p>
          </section>

          {/* 8. Data Retention */}
          <section className="space-y-3 pt-6 border-t border-[#EDEAE4]">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              8. Data Retention
            </h2>
            <p>
              We retain personal and business information only for as long as reasonably necessary to fulfil the purposes described in this Privacy Policy, including:
            </p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>Responding to enquiries and providing requested services.</li>
              <li>Managing ongoing business relationships.</li>
              <li>Maintaining quotations, project and transaction records.</li>
              <li>Meeting legal, regulatory and accounting requirements.</li>
              <li>Resolving disputes and enforcing applicable agreements.</li>
            </ul>
            <p>
              When information is no longer required, we will take reasonable steps to delete, anonymise or securely dispose of it, subject to applicable legal retention requirements.
            </p>
          </section>

          {/* 9. Your Privacy Rights */}
          <section className="space-y-3 pt-6 border-t border-[#EDEAE4]">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              9. Your Privacy Rights
            </h2>
            <p>
              Subject to applicable laws, you may have the right to:
            </p>
            <ul className="list-disc pl-6 space-y-1.5">
              <li>Request access to personal information held about you.</li>
              <li>Request correction or updating of inaccurate information.</li>
              <li>Request deletion of personal information where legally permissible.</li>
              <li>Withdraw consent where processing is based on consent.</li>
              <li>Opt out of promotional or marketing communications.</li>
              <li>Raise concerns or submit a privacy-related complaint.</li>
            </ul>
            <p>
              To exercise any applicable rights, please contact us using the details provided in the Contact Us section.
            </p>
            <p>
              We may need to verify your identity before processing certain requests.
            </p>
          </section>

          {/* 10. Third-Party Websites and Services */}
          <section className="space-y-3 pt-6 border-t border-[#EDEAE4]">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              10. Third-Party Websites and Services
            </h2>
            <p>
              Our website may contain links to third-party websites, social media platforms, maps, messaging services or other external resources.
            </p>
            <p>
              These third-party websites and services operate independently and may have their own privacy policies and data collection practices.
            </p>
            <p>
              Timex Ceramic does not control or take responsibility for the privacy practices, content or security of third-party websites. We encourage visitors to review the privacy policies of external platforms before sharing their information.
            </p>
          </section>

          {/* 11. Marketing and Promotional Communications */}
          <section className="space-y-3 pt-6 border-t border-[#EDEAE4]">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              11. Marketing and Promotional Communications
            </h2>
            <p>
              We may use your contact details to share relevant information about our tile collections, product launches, design updates, business offerings, showroom events and other services.
            </p>
            <p>
              Where required, such communications will be sent based on your consent or another lawful basis.
            </p>
            <p>
              You may opt out of promotional emails or messages at any time by using the unsubscribe facility, where available, or contacting us directly.
            </p>
            <p>
              Please note that we may continue sending essential service-related or business communications, such as enquiry responses, quotations and appointment confirmations.
            </p>
          </section>

          {/* 12. Children's Privacy */}
          <section className="space-y-3 pt-6 border-t border-[#EDEAE4]">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              12. Children&apos;s Privacy
            </h2>
            <p>
              Our website and business services are primarily intended for adults and business users.
            </p>
            <p>
              We do not knowingly collect personal information directly from children in a manner that violates applicable law. If we become aware that personal information has been collected from a child without the required consent, we will take appropriate steps in accordance with applicable legal requirements.
            </p>
          </section>

          {/* 13. Changes to This Privacy Policy */}
          <section className="space-y-3 pt-6 border-t border-[#EDEAE4]">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              13. Changes to This Privacy Policy
            </h2>
            <p>
              Timex Ceramic reserves the right to update or modify this Privacy Policy from time to time to reflect changes in our business practices, website functionality, technology or applicable laws.
            </p>
            <p>
              Any updates will be published on this page along with the revised &quot;Last Updated&quot; date.
            </p>
            <p>
              We encourage visitors to review this page periodically to remain informed about how their information is handled.
            </p>
          </section>

          {/* 14. Contact Us */}
          <section className="space-y-4 pt-6 border-t border-[#EDEAE4]">
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#101B38] tracking-tight">
              14. Contact Us
            </h2>
            <p>
              If you have any questions, concerns, requests or complaints regarding this Privacy Policy or the handling of your personal information, you may contact us using the details below.
            </p>
            <div className="bg-[#F7F5F0] border border-[#EDEAE4] rounded-[2px] p-5 sm:p-6 space-y-2 text-[#101B38]">
              <p className="font-serif text-lg font-bold text-[#101B38]">
                Timex Ceramic
              </p>
              <div className="space-y-1 text-sm sm:text-base text-[#333333]">
                <p className="font-semibold text-[#101B38]">Address:</p>
                <p>
                  402, Pratik Avenue, Opp. Shiv Sagar Restaurant,
                  <br />
                  Nehru Road, Vile Parle (East),
                  <br />
                  Mumbai &ndash; 400057, Maharashtra, India.
                </p>
              </div>
              <p className="text-sm sm:text-base text-[#333333] pt-1">
                <strong className="font-semibold text-[#101B38]">Phone:</strong>{" "}
                <a
                  href="tel:+912226122960"
                  className="text-[#C95745] hover:text-[#101B38] transition-colors"
                >
                  +91 22 2612 2960
                </a>
              </p>
              <p className="text-sm sm:text-base text-[#333333]">
                <strong className="font-semibold text-[#101B38]">Email:</strong>{" "}
                <a
                  href="mailto:info@timexceramic.com?subject=Privacy%20Policy%20Enquiry"
                  className="text-[#C95745] hover:text-[#101B38] transition-colors"
                >
                  info@timexceramic.com
                </a>
              </p>
              <p className="text-sm sm:text-base text-[#333333]">
                <strong className="font-semibold text-[#101B38]">Website:</strong>{" "}
                <a
                  href="https://www.timexceramic.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#C95745] hover:text-[#101B38] underline break-all transition-colors"
                >
                  https://www.timexceramic.com/
                </a>
              </p>
              <p className="text-sm sm:text-base text-[#333333] pt-2">
                For privacy-related requests, please mention &quot;Privacy Policy Enquiry&quot; in the subject line of your email.
              </p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
