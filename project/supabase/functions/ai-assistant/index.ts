import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { message, context } = await req.json();
    const lowerMsg = (message || "").toLowerCase();

    let response = "";

    if (lowerMsg.includes("scheme") || lowerMsg.includes("eligible") || lowerMsg.includes("yojana")) {
      response = "Based on your profile, here are eligible schemes:\n\n1. **Pradhan Mantri Awas Yojana** - Housing subsidy up to 6.5%\n2. **PM Kisan Samman Nidhi** - Rs. 6000/year for farmers\n3. **Ayushman Bharat** - Health insurance up to Rs. 5 lakh\n4. **National Scholarship Portal** - Education scholarships\n\nWould you like details on any specific scheme?";
    } else if (lowerMsg.includes("document") || lowerMsg.includes("required")) {
      response = "Common documents required for most schemes:\n\n• **Aadhaar Card** (Mandatory)\n• **Income Certificate**\n• **Caste/Community Certificate** (if applicable)\n• **Bank Account Details**\n• **Passport Size Photos**\n• **Domicile/Residence Proof**\n\nWould you like documents for a specific scheme?";
    } else if (lowerMsg.includes("office") || lowerMsg.includes("locat") || lowerMsg.includes("near me")) {
      response = "I can help you find government offices. Common offices include:\n\n• **District Collector Office** - Revenue & Administration\n• **RTO Office** - Vehicle & License Services\n• **CSC Center** - Digital Services\n• **Municipality Office** - Local Governance\n• **Taluk Office** - Revenue Services\n\nPlease share your location for nearby offices.";
    } else if (lowerMsg.includes("status") || lowerMsg.includes("track")) {
      response = "To track your application, I need:\n\n1. **Application ID/Reference Number**\n2. **Scheme Name**\n3. **Date of Application**\n\nYou can also check status on the respective scheme portal or visit your nearest CSC center.";
    } else if (lowerMsg.includes("pm kisan") || lowerMsg.includes("kisan")) {
      response = "**PM Kisan Samman Nidhi** details:\n\n• **Benefit**: Rs. 6000/year (3 installments of Rs. 2000)\n• **Eligibility**: Small & marginal farmers\n• **Documents**: Aadhaar, Land Records, Bank Account\n• **Apply**: https://pmkisan.gov.in\n• **Helpline**: 155261\n\nWould you like help with the application?";
    } else if (lowerMsg.includes("pmay") || lowerMsg.includes("housing")) {
      response = "**Pradhan Mantri Awas Yojana** details:\n\n• **Benefit**: Interest subsidy up to 6.5% on home loans\n• **Eligibility**: EWS/LIG (income up to Rs. 6 lakh/year)\n• **Documents**: Aadhaar, Income Certificate, Bank Passbook\n• **Apply**: https://pmaymis.gov.in\n• **Last Date**: December 31, 2024\n\nWould you like to check your eligibility?";
    } else if (lowerMsg.includes("student") || lowerMsg.includes("education")) {
      response = "For students, these schemes are available:\n\n1. **National Scholarship Portal**\n2. **PMSSS - Prime Minister's Scholarship**\n3. **Post Matric Scholarship**\n4. **National Means Cum Merit Scholarship**\n\nI can help you apply for any of these.";
    } else if (lowerMsg.includes("farmer") || lowerMsg.includes("agriculture")) {
      response = "For farmers, these schemes are available:\n\n1. **PM Kisan Samman Nidhi** - Rs. 6000/year\n2. **Soil Health Card Scheme**\n3. **PM Fasal Bima Yojana**\n4. **Kisan Credit Card**\n\nWould you like to know the eligibility criteria?";
    } else if (lowerMsg.includes("health") || lowerMsg.includes("medical")) {
      response = "Health-related government schemes:\n\n1. **Ayushman Bharat** - Rs. 5 lakh health coverage\n2. **PM-JAY** - Cashless treatment\n3. **National Health Mission**\n4. **Janani Suraksha Yojana**\n\nWould you like more details?";
    } else if (lowerMsg.includes("business") || lowerMsg.includes("startup")) {
      response = "For entrepreneurs and startups:\n\n1. **Startup India** - Tax exemptions, funding\n2. **Mudra Loan** - Loans up to Rs. 10 lakh\n3. **Stand-Up India** - Loans for women/SC/ST\n4. **PMEGP** - Employment generation\n\nWould you like application guidance?";
    } else {
      response = "Hello! I am YojnaSetu AI Assistant. I can help you with:\n\n• Finding eligible government schemes\n• Checking application requirements\n• Understanding eligibility criteria\n• Locating government offices\n• Tracking application status\n\nHow can I assist you today?";
    }

    return new Response(
      JSON.stringify({ response, timestamp: new Date().toISOString() }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
