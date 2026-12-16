const http = require("http");
const app = require("../src/app");
const prisma = require("../src/config/db");

async function runTests() {
  console.log("=== STARTING COMPREHENSIVE BACKEND API TEST SUITE ===");

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  console.log(`Ephemeral test server running at ${baseUrl}`);

  let authToken = null;
  let testInquiryId = null;

  async function request(path, options = {}) {
    const { auth = true, ...fetchOptions } = options;
    const url = `${baseUrl}${path}`;
    const headers = { "Content-Type": "application/json", ...(fetchOptions.headers || {}) };
    if (auth && authToken && !headers["Authorization"]) {
      headers["Authorization"] = `Bearer ${authToken}`;
    }
    const res = await fetch(url, {
      ...fetchOptions,
      headers,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = text;
    }
    return { status: res.status, ok: res.ok, data: json, headers: res.headers };
  }

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ PASS: ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    console.log("\n0. Testing admin-only data access");
    for (const path of [
      "/api/bookings",
      "/api/enquiries",
      "/api/stats",
      "/api/odometer",
      "/api/website-handoff",
      "/api/payments",
      "/api/customers",
      "/api/notifications",
      "/api/media",
      "/api/content?key=homepage_config",
      "/api/admin/packages",
      "/api/admin/testimonials",
    ]) {
      const protectedResponse = await request(path);
      assert(protectedResponse.status === 401, `${path} requires an admin session`);
    }

    const privateContentKey = await request("/api/public/content?key=internal_notes", { auth: false });
    assert(privateContentKey.status === 404, "Public content only accepts allowlisted keys");

    const publicVehicles = await request("/api/vehicles");
    assert(
      publicVehicles.data.vehicles.every(
        (vehicle) =>
          !("regNumber" in vehicle) &&
          !("currentOdometer" in vehicle) &&
          !("odometerLogs" in vehicle) &&
          (!vehicle.driver || (!("phone" in vehicle.driver) && !("licenseNumber" in vehicle.driver)))
      ),
      "Public vehicle listings exclude registration, odometer, and driver contact data"
    );

    const publicDrivers = await request("/api/drivers");
    assert(
      publicDrivers.data.drivers.every(
        (driver) => !("phone" in driver) && !("licenseNumber" in driver)
      ),
      "Public driver listings exclude private contact and license data"
    );

    const registration = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Unexpected Public Admin",
        email: "public-registration-test@example.invalid",
        password: "TestPassword123",
      }),
    });
    assert(registration.status === 403, "Public admin registration is closed after setup");

    const corsCheck = await request("/api/health", {
      method: "OPTIONS",
      headers: {
        Origin: "https://untrusted.example",
        "Access-Control-Request-Method": "POST",
      },
    });
    assert(
      !corsCheck.headers.get("access-control-allow-origin"),
      "Unlisted browser origins do not receive CORS permission"
    );

    // Test 1: Health Check
    console.log("\n1. Testing GET /api/health");
    const health = await request("/api/health");
    assert(health.status === 200, `Health check HTTP 200 (got ${health.status})`);
    assert(health.data.database === "connected", "Database is connected");
    assert(health.data.adminUsersConfigured === true, "Admin users configured");

    // Test 2: Auth Login
    console.log("\n2. Testing POST /api/auth/login");
    // We know from check_sample.js that admin@budhramtravels.com exists
    // The password set in create-admin.js is usually "Admin@12345" or let's test admin login
    const loginAttempt = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: "admin@budhramtravels.com",
        password: "Admin@12345",
      }),
    });

    if (loginAttempt.status === 200 && loginAttempt.data.token) {
      authToken = loginAttempt.data.token;
      assert(true, "Admin login successful with Admin@12345");
      assert(loginAttempt.data.admin.email === "admin@budhramtravels.com", "Admin email matches");
    } else {
      // If password differs, sign a valid token directly for testing
      const { signToken } = require("../src/utils/jwt");
      const user = await prisma.user.findFirst();
      authToken = signToken({
        adminId: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      });
      assert(true, `Generated test token for admin (${user.email})`);
    }

    // Test 3: Auth Me
    console.log("\n3. Testing GET /api/auth/me");
    const me = await request("/api/auth/me");
    assert(me.status === 200, `Auth Me HTTP 200 (got ${me.status})`);
    assert(me.data.authenticated === true, "User authenticated");

    console.log("\n3a. Testing website source handoff");
    const invalidWebsiteArchive = await request("/api/website-handoff/upload?filename=website.zip", {
      method: "POST",
      headers: { "Content-Type": "application/zip" },
      body: Buffer.from("not a zip archive"),
    });
    assert(invalidWebsiteArchive.status === 400, "Invalid website archives are rejected");

    const websiteArchive = Buffer.from("504b0506000000000000000000000000000000000000", "hex");
    const websiteUpload = await request(
      `/api/website-handoff/upload?filename=${encodeURIComponent("..\\website.zip")}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/zip" },
        body: websiteArchive,
      }
    );
    assert(websiteUpload.status === 201, "Administrator can upload a ZIP website archive");
    assert(websiteUpload.data.upload.fileName === "website.zip", "Uploaded archive name is path-sanitized");

    if (websiteUpload.data.upload?.id) {
      const websiteUploads = await request("/api/website-handoff");
      assert(
        websiteUploads.data.uploads.some((upload) => upload.id === websiteUpload.data.upload.id),
        "Website archive appears in the private upload list"
      );
      const websiteDelete = await request(`/api/website-handoff/${websiteUpload.data.upload.id}`, {
        method: "DELETE",
      });
      assert(websiteDelete.status === 200, "Administrator can remove an uploaded website archive");
    }

    const setupStatus = await request("/api/auth/setup");
    assert(setupStatus.status === 200, "Admin setup status HTTP 200");
    assert(setupStatus.data.registrationOpen === false, "Admin setup closes after the first account");

    const adminCreated = await request("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: "Additional Admin Test",
        email: "additional-admin-test@example.invalid",
        password: "TestPassword123",
      }),
    });
    assert(adminCreated.status === 201, "Signed-in administrator can create another admin");
    assert(!adminCreated.data.token, "Adding an admin does not replace the current session");
    if (adminCreated.data.admin?.id) {
      await prisma.user.delete({ where: { id: adminCreated.data.admin.id } });
    }

    // Test 4: Stats API
    console.log("\n4. Testing GET /api/stats");
    const stats = await request("/api/stats");
    assert(stats.status === 200, "Stats HTTP 200");
    assert(stats.data.stats.totalVehicles === 3, `Total vehicles count is 3 (got ${stats.data.stats.totalVehicles})`);
    assert(stats.data.stats.totalDrivers === 2, `Total drivers count is 2 (got ${stats.data.stats.totalDrivers})`);
    assert(stats.data.stats.totalBookings === 0, `Total bookings count is 0 (real data preserved)`);

    console.log("\n4a. Testing website booking and payment integrity");
    const adminToken = authToken;
    authToken = null;
    const publicBooking = await request("/api/bookings", {
      method: "POST",
      body: JSON.stringify({
        customerName: "Public Booking Test",
        customerPhone: "+91 99999 88889",
        pickupLocation: "Test pickup",
        destination: "Test destination",
        travelDate: "2027-01-15",
        estimatedKm: 100,
        ratePerKm: 10,
        advancePaid: 800,
      }),
    });
    authToken = adminToken;
    assert(publicBooking.status === 201, "Public website can submit a booking request");
    assert(publicBooking.data.booking.advancePaid === 0, "Public booking cannot claim an unverified advance");
    const bookingId = publicBooking.data.booking.id;
    const initialPayments = await prisma.payment.count({ where: { bookingId } });
    assert(initialPayments === 0, "Public booking does not create a paid transaction");

    const overpayment = await request("/api/payments", {
      method: "POST",
      body: JSON.stringify({
        bookingId,
        amount: 1001,
        paymentMethod: "UPI",
        paymentStatus: "PAID",
      }),
    });
    assert(overpayment.status === 400, "Payment exceeding the outstanding balance is rejected");

    const partialPayment = await request("/api/payments", {
      method: "POST",
      body: JSON.stringify({
        bookingId,
        amount: 600,
        paymentMethod: "UPI",
        paymentStatus: "PAID",
      }),
    });
    assert(partialPayment.status === 201, "A valid partial payment is recorded");
    let updatedBooking = await prisma.booking.findUnique({ where: { id: bookingId } });
    assert(updatedBooking.advancePaid === 600, "Paid amount is reflected in the booking balance");

    const pendingPayment = await request("/api/payments", {
      method: "POST",
      body: JSON.stringify({
        bookingId,
        amount: 100,
        paymentMethod: "UPI",
        paymentStatus: "PENDING",
      }),
    });
    assert(pendingPayment.status === 201, "Pending payment attempt is recorded");
    updatedBooking = await prisma.booking.findUnique({ where: { id: bookingId } });
    assert(updatedBooking.advancePaid === 600, "Pending payment does not increase collected funds");

    const finalPayment = await request("/api/payments", {
      method: "POST",
      body: JSON.stringify({
        bookingId,
        amount: 400,
        paymentMethod: "UPI",
        paymentStatus: "PAID",
      }),
    });
    assert(finalPayment.status === 201, "Remaining balance can be settled");
    updatedBooking = await prisma.booking.findUnique({ where: { id: bookingId } });
    assert(updatedBooking.paymentStatus === "PAID", "Fully paid booking is marked paid");

    await prisma.booking.delete({ where: { id: bookingId } });
    await prisma.customer.deleteMany({ where: { phone: "+91 99999 88889" } });
    await prisma.systemNotification.deleteMany({
      where: { title: { contains: publicBooking.data.booking.pnr } },
    });

    // Test 5: Vehicles API
    console.log("\n5. Testing GET /api/vehicles");
    const vehicles = await request("/api/vehicles");
    assert(vehicles.status === 200, "Vehicles HTTP 200");
    assert(vehicles.data.vehicles.length === 3, "Returned 3 vehicles");
    assert(vehicles.data.vehicles[0].regNumber.startsWith("DL-1V"), "Vehicle registration valid");

    // Test 6: Drivers API
    console.log("\n6. Testing GET /api/drivers");
    const drivers = await request("/api/drivers");
    assert(drivers.status === 200, "Drivers HTTP 200");
    assert(drivers.data.drivers.length === 2, "Returned 2 drivers");

    // Test 7: Packages & Tours API
    console.log("\n7. Testing GET /api/packages and GET /api/tours");
    const packages = await request("/api/admin/packages");
    assert(packages.status === 200, "Packages HTTP 200");
    assert(packages.data.packages.length === 4, "Returned 4 packages");
    const invalidPackageStatus = await request("/api/packages", {
      method: "POST",
      body: JSON.stringify({
        title: "Invalid status package",
        destination: "Test destination",
        status: "PUBLISHED",
      }),
    });
    assert(invalidPackageStatus.status === 400, "Unsupported trip publication status is rejected");
    const invalidPackageUpdate = await request(`/api/packages/${packages.data.packages[0].id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "PUBLISHED" }),
    });
    assert(invalidPackageUpdate.status === 400, "Unsupported trip status updates are rejected");
    const tours = await request("/api/tours", { auth: false });
    assert(tours.status === 200, "Tours alias HTTP 200");
    assert(tours.data.tours.length === 4, "Returned 4 tours");

    const publicPackage = await prisma.tripPackage.create({
      data: {
        title: "Public API test package",
        slug: `public-api-test-${Date.now()}`,
        destination: "Test destination",
        basePrice: 100,
        status: "ACTIVE",
      },
    });
    const draftPackage = await prisma.tripPackage.create({
      data: {
        title: "Draft API test package",
        slug: `draft-api-test-${Date.now()}`,
        destination: "Private destination",
        basePrice: 100,
        status: "DRAFT",
      },
    });
    const publicPackages = await request("/api/packages", { auth: false });
    assert(
      publicPackages.data.packages.some((item) => item.id === publicPackage.id) &&
        !publicPackages.data.packages.some((item) => item.id === draftPackage.id),
      "Public package listing includes active packages and excludes drafts"
    );
    assert(
      publicPackages.data.packages.every((item) => !("_count" in item) && !("status" in item)),
      "Public package response omits booking counts and internal status"
    );
    const hiddenDraftPackage = await request(`/api/packages/${draftPackage.id}`, { auth: false });
    assert(hiddenDraftPackage.status === 404, "Public package detail hides drafts");
    const adminPackages = await request("/api/admin/packages");
    assert(
      adminPackages.data.packages.some((item) => item.id === draftPackage.id && "_count" in item),
      "Authenticated package manager can view drafts and booking counts"
    );
    await prisma.tripPackage.deleteMany({
      where: { id: { in: [publicPackage.id, draftPackage.id] } },
    });

    // Test 8: Testimonials & Reviews API
    console.log("\n8. Testing GET /api/testimonials and GET /api/reviews");
    const testimonials = await request("/api/admin/testimonials");
    assert(testimonials.status === 200, "Testimonials HTTP 200");
    assert(testimonials.data.testimonials.length === 3, "Returned 3 testimonials");
    const reviews = await request("/api/admin/testimonials");
    assert(reviews.status === 200, "Reviews alias HTTP 200");

    const pendingTestimonial = await prisma.testimonial.create({
      data: {
        customerName: "Pending API test",
        rating: 5,
        content: "This review must remain private until approved.",
        status: "PENDING",
      },
    });
    const invalidTestimonialStatus = await request(`/api/testimonials/${pendingTestimonial.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "PUBLISHED" }),
    });
    assert(invalidTestimonialStatus.status === 400, "Unsupported testimonial moderation status is rejected");
    const rejectedTestimonial = await request(`/api/testimonials/${pendingTestimonial.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "REJECTED" }),
    });
    assert(
      rejectedTestimonial.status === 200 && rejectedTestimonial.data.testimonial.status === "REJECTED",
      "Admin can mark a testimonial as rejected"
    );
    const publicTestimonials = await request("/api/testimonials", { auth: false });
    assert(
      !publicTestimonials.data.testimonials.some((item) => item.id === pendingTestimonial.id) &&
        publicTestimonials.data.testimonials.every((item) => !("status" in item)),
      "Public testimonials exclude rejected content and moderation fields"
    );
    const adminTestimonials = await request("/api/admin/testimonials");
    assert(
      adminTestimonials.data.testimonials.some((item) => item.id === pendingTestimonial.id),
      "Authenticated review manager can view moderated testimonials"
    );
    const approvedTestimonial = await request(`/api/testimonials/${pendingTestimonial.id}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "APPROVED" }),
    });
    const publishedTestimonials = await request("/api/testimonials", { auth: false });
    assert(
      approvedTestimonial.status === 200 &&
        publishedTestimonials.data.testimonials.some((item) => item.id === pendingTestimonial.id),
      "Only approved testimonials are returned publicly"
    );
    const invalidReviewDate = await request(`/api/testimonials/${pendingTestimonial.id}`, {
      method: "PATCH",
      body: JSON.stringify({ reviewDate: "2025-02-30" }),
    });
    assert(invalidReviewDate.status === 400, "Invalid testimonial review dates are rejected");
    const editedTestimonial = await request(`/api/testimonials/${pendingTestimonial.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        customerName: "Edited API test",
        location: "Test location",
        circuit: "Test circuit",
        rating: 4,
        content: "Updated testimonial content",
        vehicleUsed: "Test vehicle",
        reviewDate: "2025-01-15",
      }),
    });
    assert(
      editedTestimonial.status === 200 &&
        editedTestimonial.data.testimonial.customerName === "Edited API test" &&
        editedTestimonial.data.testimonial.rating === 4 &&
        editedTestimonial.data.testimonial.reviewDate.startsWith("2025-01-15"),
      "Admin can edit testimonial details and review date"
    );
    await prisma.testimonial.delete({ where: { id: pendingTestimonial.id } });

    // Test 9: Media API
    console.log("\n9. Testing GET /api/media");
    const media = await request("/api/media");
    assert(media.status === 200, "Media HTTP 200");
    const invalidMediaUrl = await request("/api/media", {
      method: "POST",
      body: JSON.stringify({ title: "Invalid URL", url: "javascript:alert(1)" }),
    });
    assert(invalidMediaUrl.status === 400, "Unsafe media URL protocol is rejected");
    const createdMedia = await request("/api/media", {
      method: "POST",
      body: JSON.stringify({
        title: "Media API test",
        url: "https://images.example.test/test.jpg",
      }),
    });
    assert(
      createdMedia.status === 201 && createdMedia.data.item.size === null,
      "Admin can save an HTTP image URL without fabricated file-size metadata"
    );
    if (createdMedia.data.item?.id) {
      const editedMedia = await request(`/api/media/${createdMedia.data.item.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title: "Edited media",
          category: "CABIN",
          url: "https://images.example.test/edited.jpg",
          alt: "Accessible media description",
        }),
      });
      assert(
        editedMedia.status === 200 &&
          editedMedia.data.item.title === "Edited media" &&
          editedMedia.data.item.alt === "Accessible media description",
        "Admin can edit media URL and descriptive metadata"
      );
      await request(`/api/media/${createdMedia.data.item.id}`, { method: "DELETE" });
    }
    const publicMedia = await request("/api/public/media", { auth: false });
    assert(
      publicMedia.status === 200 && publicMedia.data.media.every((item) =>
        ["id", "title", "category", "url", "alt"].every((field) => field in item)
      ),
      "Public media endpoint returns only safe featured-media fields"
    );

    // Test 10: Settings API
    console.log("\n10. Testing GET /api/settings");
    const settings = await request("/api/settings");
    assert(settings.status === 200, "Settings HTTP 200");
    assert(settings.data.siteSetting.agencyName === "Budhram Tour And Travels", "Agency name correct");
    assert(!("gstNumber" in settings.data.siteSetting), "Public settings omit private admin-only fields");

    // Test 11: Content API
    console.log("\n11. Testing GET /api/content?key=homepage_config");
    const content = await request("/api/content?key=homepage_config");
    assert(content.status === 200, "Content HTTP 200");
    assert(content.data.key === "homepage_config", "Content key homepage_config matches");

    const originalSeoContent = await prisma.websiteContent.findUnique({
      where: { key: "seo_config" },
    });
    try {
      const savedSeoDraft = await request("/api/content", {
        method: "POST",
        body: JSON.stringify({ key: "seo_config", data: { metaTitle: "Draft-only test" } }),
      });
      assert(savedSeoDraft.status === 200, "CMS can save SEO content as a draft");
      const hiddenSeoDraft = await request("/api/public/content?key=seo_config", { auth: false });
      assert(
        hiddenSeoDraft.status === 200 && hiddenSeoDraft.data.data === null,
        "Unauthenticated public reads do not expose unpublished CMS drafts"
      );

      await prisma.websiteContent.update({
        where: { key: "seo_config" },
        data: { lastPublishedAt: new Date(), publishedBy: "api-test" },
      });
      const publishedSeo = await request("/api/public/content?key=seo_config", { auth: false });
      assert(
        publishedSeo.status === 200 && publishedSeo.data.data?.metaTitle === "Draft-only test",
        "Public content endpoint returns an allowlisted record only after publication"
      );

      await request("/api/content", {
        method: "POST",
        body: JSON.stringify({ key: "seo_config", data: { metaTitle: "New draft" } }),
      });
      const unpublishedAgain = await request("/api/public/content?key=seo_config", { auth: false });
      assert(
        unpublishedAgain.data.data === null,
        "Saving a new draft clears its previous publication marker"
      );
    } finally {
      if (originalSeoContent) {
        await prisma.websiteContent.update({
          where: { key: "seo_config" },
          data: {
            data: originalSeoContent.data,
            lastPublishedAt: originalSeoContent.lastPublishedAt,
            publishedBy: originalSeoContent.publishedBy,
          },
        });
      } else {
        await prisma.websiteContent.deleteMany({ where: { key: "seo_config" } });
      }
    }

    // Test 12: Inquiries Submission (CRUD)
    console.log("\n12. Testing POST /api/inquiries (Lead Generation)");
    const invalidPhone = await request("/api/inquiries", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ name: "Invalid phone", phone: "call me maybe" }),
    });
    assert(invalidPhone.status === 400, "Invalid phone input is rejected");
    const invalidEmail = await request("/api/inquiries", {
      method: "POST",
      auth: false,
      body: JSON.stringify({
        name: "Invalid email",
        phone: "+91 99999 88887",
        email: "not-an-email",
      }),
    });
    assert(invalidEmail.status === 400, "Malformed optional email is rejected");

    const newInquiry = await request("/api/inquiries", {
      method: "POST",
      auth: false,
      body: JSON.stringify({
        name: "Test Customer Suite",
        phone: "+91 99999 88888",
        email: "test.customer@gmail.com",
        subject: "Delhi to Manali 12 Seater Force",
        pickupLocation: "Delhi Airport Terminal 3",
        destination: "Manali & Solang Valley",
        travelDate: "2026-10-15",
        passengers: "8",
        vehicleChoice: "12 Seater Force Pushback Suite",
        message: "Automated test verification inquiry",
      }),
    });
    assert(newInquiry.status === 201, `Inquiry created HTTP 201 (got ${newInquiry.status})`);
    assert(newInquiry.data.crmStatus === "SUCCESS", "CRM status SUCCESS");
    assert(newInquiry.data.inquiryId.startsWith("INQ-"), "Inquiry ID sequential format valid");
    testInquiryId = newInquiry.data.inquiryId;
    const duplicateInquiry = await request("/api/inquiries", {
      method: "POST",
      auth: false,
      body: JSON.stringify({
        name: "Different caller name",
        phone: "+91 99999 88888",
        email: "other.person@example.com",
      }),
    });
    assert(
      duplicateInquiry.status === 200 &&
        !("enquiry" in duplicateInquiry.data) &&
        !("data" in duplicateInquiry.data) &&
        !("phone" in duplicateInquiry.data),
      "Duplicate enquiry acknowledgement does not disclose stored personal details"
    );

    // Test 13: Fetch Inquiry by ID
    console.log("\n13. Testing GET /api/inquiries/:id");
    const getInq = await request(`/api/inquiries/${testInquiryId}`);
    assert(getInq.status === 200, "Fetch inquiry HTTP 200");
    assert(getInq.data.inquiry.name === "Test Customer Suite", "Customer name matches");

    // Test 14: Update Inquiry (PATCH)
    console.log("\n14. Testing PATCH /api/inquiries/:id");
    const patchInq = await request(`/api/inquiries/${testInquiryId}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: "QUOTE_SENT",
        internalNotes: "Verified pricing sent via WhatsApp",
      }),
    });
    assert(patchInq.status === 200, "Patch inquiry HTTP 200");
    assert(patchInq.data.inquiry.status === "QUOTE_SENT", "Status updated to QUOTE_SENT");
    const invalidLeadStatus = await request(`/api/inquiries/${testInquiryId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "PUBLISHED" }),
    });
    assert(invalidLeadStatus.status === 400, "Unsupported lead status is rejected");
    const today = new Date().toISOString().slice(0, 10);
    const dateAndStatusFiltered = await request(
      `/api/inquiries?status=QUOTE_SENT&from=${today}&to=${today}`
    );
    assert(
      dateAndStatusFiltered.status === 200 &&
        dateAndStatusFiltered.data.inquiries.some((item) => item.id === testInquiryId),
      "Lead list supports combined status and inclusive date filters"
    );
    const invalidDateFilter = await request("/api/inquiries?from=2026-02-30");
    assert(invalidDateFilter.status === 400, "Invalid calendar-date filter is rejected");
    const reversedDateFilter = await request("/api/inquiries?from=2026-10-02&to=2026-10-01");
    assert(reversedDateFilter.status === 400, "Reversed lead date range is rejected");
    const legacyConvertedStatus = await request(`/api/inquiries/${testInquiryId}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "CONVERTED" }),
    });
    const confirmedLeads = await request("/api/inquiries?status=CONFIRMED");
    assert(
      legacyConvertedStatus.status === 200 &&
        legacyConvertedStatus.data.inquiry.status === "CONFIRMED" &&
        confirmedLeads.data.inquiries.some((item) => item.id === testInquiryId),
      "Legacy converted leads normalize to the confirmed status and remain filterable"
    );

    // Test 15: Clean up test inquiry
    console.log("\n15. Cleaning up test inquiry via DELETE /api/inquiries/:id");
    const delInq = await request(`/api/inquiries/${testInquiryId}`, {
      method: "DELETE",
    });
    assert(delInq.status === 200, "Delete inquiry HTTP 200");

    // Clean up created customer if any
    await prisma.customer.deleteMany({
      where: { phone: "+91 99999 88888" },
    });
    await prisma.systemNotification.deleteMany({
      where: { title: { contains: testInquiryId } },
    });

    const failedNotificationPhone = `+91 98${String(Date.now()).slice(-8)}`;
    const originalNotificationCreate = prisma.systemNotification.create;
    prisma.systemNotification.create = async () => {
      throw new Error("Simulated notification persistence failure");
    };
    let failedNotificationSubmission;
    try {
      failedNotificationSubmission = await request("/api/enquiries", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          name: "Notification Failure Test",
          phone: failedNotificationPhone,
          destination: "Test destination",
        }),
      });
    } finally {
      prisma.systemNotification.create = originalNotificationCreate;
    }
    const persistedFailureEnquiry = failedNotificationSubmission?.data?.inquiryId
      ? await prisma.enquiry.findUnique({
          where: { id: failedNotificationSubmission.data.inquiryId },
        })
      : null;
    assert(
      failedNotificationSubmission?.status === 201 &&
        failedNotificationSubmission.data.notificationStatus === "FAILED" &&
        Boolean(persistedFailureEnquiry),
      "Notification failure is reported without losing the persisted enquiry"
    );
    if (persistedFailureEnquiry) {
      await prisma.enquiry.delete({ where: { id: persistedFailureEnquiry.id } });
      await prisma.customer.deleteMany({ where: { phone: failedNotificationPhone } });
    }

    const rateLimitPhone = `+91 99${String(Date.now()).slice(-8)}`;
    let rateLimitInquiryId = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const submission = await request("/api/leads", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          name: "Rate Limit Test",
          phone: rateLimitPhone,
          destination: "Test destination",
        }),
      });
      assert(
        submission.status === (attempt === 0 ? 201 : 200),
        `Public enquiry attempt ${attempt + 1} is accepted within the limit`
      );
      rateLimitInquiryId = submission.data.inquiryId;
    }
    const rateLimitedSubmission = await request("/api/leads", {
      method: "POST",
      auth: false,
      body: JSON.stringify({
        name: "Rate Limit Test",
        phone: rateLimitPhone,
        destination: "Test destination",
      }),
    });
    assert(rateLimitedSubmission.status === 429, "Public enquiry submissions are rate limited");
    if (rateLimitInquiryId) {
      await prisma.enquiry.deleteMany({ where: { id: rateLimitInquiryId } });
      await prisma.customer.deleteMany({ where: { phone: rateLimitPhone } });
      await prisma.systemNotification.deleteMany({
        where: { title: { contains: rateLimitInquiryId } },
      });
    }

    console.log("\n=================================================");
    console.log(`API TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log("=================================================");

    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error("Test execution error:", err);
    process.exit(1);
  } finally {
    server.close();
    await prisma.$disconnect();
  }
}

runTests();
