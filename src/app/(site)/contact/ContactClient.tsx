"use client";

import React, { useState } from "react";
import { Reveal } from "@/components/animations/Reveal";
import { Mail, Phone, Printer, MapPin, Clock, Check, AlertCircle } from "lucide-react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Dropdown from "@/components/ui/Dropdown";
import { createInquiry } from "@/actions/inquiry";
import {
  filterNameInput,
  validateName,
  filterPhoneInput,
  validatePhone,
  validateEmail,
} from "@/lib/validation";

export function ContactClient() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    inquiryType: "architect",
    message: "",
    honeypot: "",
  });

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const addressInfo = {
    icon: <MapPin className="w-4 h-4 text-[#C95745]" />,
    title: "Address",
    detail: (
      <>
        402, Pratik Avenue, Opp. Shiv Sagar Rest., Nehru Road,
        <br />
        Vile Parle (E), Mumbai - 400 057, India
      </>
    ),
  };

  const WHATSAPP_URL =
    "https://api.whatsapp.com/send/?phone=919022481760&text=Hello%21+I+found+Timex+Ceramic+through+your+website+and+I%27m+interested+in+your+premium+tile+collection.+Please+share+your+latest+catalogue%2C+pricing%2C+available+sizes%2C+finishes%2C+and+help+me+choose+the+right+tiles+for+my+project.+I+would+also+like+to+know+about+product+availability+and+delivery+timelines.";

  const callWhatsappItems: {
    icon: React.ReactNode;
    title: string;
    detail: React.ReactNode;
  }[] = [
    {
      icon: <Phone className="w-4 h-4 text-[#C95745]" />,
      title: "Call",
      detail: (
        <>
          <a
            href="tel:+912226122960"
            className="hover:text-[#C95745] transition-colors whitespace-nowrap"
          >
            +91 - 22 - 2612 2960
          </a>
          <br />
          <a
            href="tel:+919022481760"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[#C95745] transition-colors whitespace-nowrap"
          >
            +91 90224 81760
          </a>
        </>
      ),
    },
    {
      icon: (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 text-[#C95745]"
          aria-hidden="true"
        >
          <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9l-5.05.9" />
          <path d="M9 10a.5.5 0 0 0 1 0v-1a.5.5 0 0 0-1 0v1a5 5 0 0 0 5 5h1a.5.5 0 0 0 0-1h-1a.5.5 0 0 0 0 1" />
        </svg>
      ),
      title: "WhatsApp",
      detail: (
        <a
          href={WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-[#C95745] transition-colors whitespace-nowrap"
        >
          +91 90224 81760
        </a>
      ),
    },
  ];

  const emailFaxItems: {
    icon: React.ReactNode;
    title: string;
    detail: React.ReactNode;
  }[] = [
    {
      icon: <Mail className="w-4 h-4 text-[#C95745]" />,
      title: "Email",
      detail: (
        <a
          href="mailto:info@timexceramic.com"
          className="hover:text-[#C95745] transition-colors"
        >
          info@timexceramic.com
        </a>
      ),
    },
    {
      icon: <Printer className="w-4 h-4 text-[#C95745]" />,
      title: "Fax",
      detail: (
        <span
          className="hover:text-[#C95745] transition-colors whitespace-nowrap"
        >
          +91 - 22 - 2612 2930
        </span>
      ),
    },
  ];

  const renderContactItem = (
    info: { icon: React.ReactNode; title: string; detail: React.ReactNode },
    extraClassName = ""
  ) => (
    <div key={info.title} className={extraClassName}>
      <div className="flex items-center gap-2.5">
        <div className="p-2 bg-[#EDEAE4] rounded-[2px] w-fit shrink-0">
          {info.icon}
        </div>
        <h4 className="font-serif text-base font-bold text-[#101B38] leading-snug">
          {info.title}
        </h4>
      </div>
      <div className="text-sm text-[#333333]/70 font-light leading-relaxed mt-1.5">
        {info.detail}
      </div>
    </div>
  );

  const handleBlur = (field: string) => {
    const errors = { ...fieldErrors };
    if (field === "name") {
      const res = validateName(formData.name);
      if (!res.valid) errors.name = res.error || "Invalid name";
      else delete errors.name;
    }
    if (field === "phone") {
      const res = validatePhone(formData.phone);
      if (!res.valid) errors.phone = res.error || "Invalid phone number";
      else delete errors.phone;
    }
    if (field === "email") {
      const res = validateEmail(formData.email, true);
      if (!res.valid) errors.email = res.error || "Invalid email";
      else delete errors.email;
    }
    setFieldErrors(errors);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    // Validate all fields
    const nameCheck = validateName(formData.name);
    const phoneCheck = validatePhone(formData.phone);
    const emailCheck = validateEmail(formData.email, true);

    const errors: Record<string, string> = {};
    if (!nameCheck.valid) errors.name = nameCheck.error || "Invalid name";
    if (!phoneCheck.valid) errors.phone = phoneCheck.error || "Invalid phone";
    if (!emailCheck.valid) errors.email = emailCheck.error || "Invalid email";

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMsg("Please fix the highlighted errors before submitting.");
      return;
    }

    setFieldErrors({});
    setLoading(true);
    setErrorMsg("");
    setSuccess(false);

    const typeMap: Record<string, any> = {
      residential: "GENERAL",
      architect: "ARCHITECT_REGISTRATION",
      dealer: "DEALER_REGISTRATION",
      export: "BULK_INQUIRY",
    };

    const res = await createInquiry({
      type: typeMap[formData.inquiryType] || "GENERAL",
      name: formData.name,
      email: formData.email,
      phone: formData.phone,
      message: formData.message,
      pageSource: "Contact Page",
      honeypot: formData.honeypot,
    });

    setLoading(false);
    if (res.success) {
      setSuccess(true);
      setFormData({ name: "", email: "", phone: "", inquiryType: "architect", message: "", honeypot: "" });
    } else {
      setErrorMsg(res.error || "Failed to submit inquiry. Please try again.");
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] relative overflow-hidden">
      {/* Header section */}
      <section className="py-20 md:py-28 relative z-10 bg-[#EDEAE4] border-b border-[#DED9D0]">
        <div className="max-w-5xl mx-auto px-6 text-center space-y-4">
          <span className="text-[10px] tracking-[0.3em] text-[#C95745] font-semibold uppercase block">CONNECT WITH TIMEX CERAMIC</span>
          <h1 className="font-serif text-[45px] font-bold text-[#101B38] leading-tight tracking-tight">Contact Us</h1>
          <p className="text-base md:text-lg text-[#333333]/80 font-light leading-relaxed">
              Explore Premium Imported Tiles in Mumbai
            </p>
          <div className="w-16 h-[2px] bg-[#C95745] mx-auto my-4" />
          <p className="text-sm md:text-base text-[#333333]/80 font-light max-w-2xl mx-auto leading-relaxed">
            Looking for designer imported tiles for your next project? Connect with Timex Ceramic to explore premium ceramic and porcelain tile collections, request product information and discuss your residential or commercial requirements.
          </p>
        </div>
      </section>

      {/* Grid section */}
      <section className="py-14 md:py-20 max-w-6xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12 items-start lg:items-stretch relative z-10">
        {/* Left Column: Contact Information & Location Map */}
        <Reveal direction="left" className="min-w-0 flex flex-col gap-5 lg:h-full">
          <div className="space-y-2">
            <span className="text-[10px] tracking-[0.25em] text-[#C95745] font-semibold uppercase block">Discover Timex Ceramic</span>
            <h2 className="font-serif text-2xl font-bold tracking-tight text-[#101B38]">Let's Connect. Let's Create.</h2>
            <p className="text-sm text-[#333333]/80 font-light leading-relaxed">
              Looking for premium imported tiles in Mumbai? Connect with <span className="text-[#C95745]">Timex Ceramic.</span>
            </p>
          </div>

          <div className="flex flex-col gap-3.5">
            <Card className="p-4 bg-[#FCFBF8] border border-[#DED9D0] rounded-[2px] shadow-xs flex flex-col justify-start hover:border-[#101B38]/30 transition-all">
              {renderContactItem(addressInfo)}
            </Card>
            <Card className="p-4 bg-[#FCFBF8] border border-[#DED9D0] rounded-[2px] shadow-xs hover:border-[#101B38]/30 transition-all">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-0">
                <div className="flex flex-col gap-4 sm:pr-6">
                  {callWhatsappItems.map((item) => renderContactItem(item))}
                </div>
                <div className="border-t border-[#DED9D0] pt-4 sm:border-t-0 sm:pt-0 sm:border-l sm:pl-6 flex flex-col gap-4 justify-start">
                  {emailFaxItems.map((item) =>
                    renderContactItem(item, item.title === "Fax" ? "lg:mt-[20px]" : "")
                  )}
                </div>
              </div>
            </Card>
          </div>

          {/* Left-Column Embedded Google Map */}
          <div
            aria-label="Timex Ceramic Location Map"
            className="w-full bg-[#FCFBF8] border border-[#DED9D0] shadow-xs rounded-[2px] overflow-hidden lg:flex-1 flex flex-col"
          >
            <iframe
              title="Timex Ceramic Location Map"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3769.98!2d72.8461817!3d19.098663!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3be7c9b3e533a15f%3A0x187d9dba2b1a4f6b!2sTimex%20Ceramic!5e0!3m2!1sen!2sin!4v1700000000000!5m2!1sen!2sin"
              loading="lazy"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-[240px] sm:h-[260px] lg:h-full lg:min-h-[210px] border-0 block"
            />
          </div>
        </Reveal>

        {/* Right Column: Contact Form */}
        <Reveal direction="right" className="min-w-0 lg:flex lg:flex-col lg:h-full">
          <Card className="p-6 md:p-8 bg-[#FCFBF8] border border-[#DED9D0] shadow-xs rounded-[2px] relative overflow-hidden lg:flex-1 lg:flex lg:flex-col">
            <div className="mb-6 space-y-2 text-left">
              <h3 className="font-serif text-2xl font-bold tracking-tight text-[#101B38]">Discuss Your Project With Us</h3>
              <p className="text-sm text-[#333333]/80 font-light leading-relaxed">
                Looking for the right tiles for your project? Share your requirements and our team will help you explore suitable collections.
              </p>
            </div>

            {success ? (
              <div className="py-12 lg:my-auto text-center space-y-4">
                <div className="w-16 h-16 bg-[#EDEAE4] text-[#101B38] rounded-[2px] flex items-center justify-center mx-auto">
                  <Check className="w-8 h-8 text-[#101B38]" />
                </div>
                <h4 className="font-serif text-xl font-bold text-[#101B38]">Inquiry Sent Successfully!</h4>
                <p className="text-xs text-[#333333]/70 max-w-sm mx-auto font-light leading-relaxed">
                  Thank you for reaching out. Our project consultation team will review your message and reply within 24 business hours.
                </p>
                <button
                  onClick={() => setSuccess(false)}
                  className="mt-4 text-xs font-semibold text-[#101B38] hover:text-[#C95745] hover:underline uppercase tracking-wider cursor-pointer"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5 lg:flex-1 lg:flex lg:flex-col" noValidate>
                {/* Honeypot field for bot protection */}
                <input
                  type="text"
                  name="user_note_hp"
                  value={formData.honeypot}
                  onChange={(e) => setFormData({ ...formData, honeypot: e.target.value })}
                  tabIndex={-1}
                  autoComplete="off"
                  className="hidden"
                  aria-hidden="true"
                />

                {errorMsg && (
                  <div className="p-3 bg-red-50 border border-red-200 text-[#C95745] text-xs rounded-[2px] font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <Input
                    label="Your Name *"
                    placeholder="John Doe"
                    required
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: filterNameInput(e.target.value) })
                    }
                    onBlur={() => handleBlur("name")}
                    error={fieldErrors.name}
                    className="focus:border-[#101B38] focus:ring-[#101B38]/30 rounded-[2px]"
                  />
                  <Input
                    label="Email Address *"
                    type="email"
                    placeholder="john@example.com"
                    required
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value.trim() })}
                    onBlur={() => handleBlur("email")}
                    error={fieldErrors.email}
                    className="focus:border-[#101B38] focus:ring-[#101B38]/30 rounded-[2px]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <Input
                    label="Phone Number *"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    leftAddon="+91"
                    placeholder="10-digit mobile number"
                    required
                    value={formData.phone}
                    onChange={(e) =>
                      setFormData({ ...formData, phone: filterPhoneInput(e.target.value) })
                    }
                    onBlur={() => handleBlur("phone")}
                    error={fieldErrors.phone}
                    className="focus:border-[#101B38] focus:ring-[#101B38]/30 rounded-[2px]"
                  />
                  <Dropdown
                    label="Inquiry Type"
                    value={formData.inquiryType}
                    onChange={(e) => setFormData({ ...formData, inquiryType: e.target.value })}
                    options={[
                      { value: "residential", label: "Residential Owner" },
                      { value: "architect", label: "Architect / Interior Designer" },
                      { value: "dealer", label: "Wholesale / Dealership" },
                      { value: "export", label: "Export / International Trade" }
                    ]}
                  />
                </div>
                <div className="lg:flex-1 lg:flex lg:flex-col [&>div]:lg:flex-1 [&>div]:lg:flex [&>div]:lg:flex-col">
                  <Input
                    label="Your Message *"
                    textarea
                    rows={5}
                    placeholder="Detail your project dimensions, looks required, and sample requirements..."
                    required
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    className="focus:border-[#101B38] focus:ring-[#101B38]/30 rounded-[2px] lg:flex-1 lg:min-h-[120px]"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 bg-[#101B38] text-[#FCFBF8] hover:bg-[#C95745] rounded-[2px] font-medium uppercase tracking-widest text-xs cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? "Sending Inquiry..." : "Submit Inquiry"}
                </Button>
              </form>
            )}
          </Card>
        </Reveal>
      </section>
    </div>
  );
}

