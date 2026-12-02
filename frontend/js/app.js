(function () {
  const STORAGE_TOKEN_KEY = "arise_auth_token_v1";
  const STORAGE_USER_KEY = "arise_demo_user_v1";
  const STORAGE_REGION_KEY = "arise_selected_region_v1";
  const STORAGE_PROMPTED_KEY = "arise_auth_prompted_v1";

  const API_BASE = (window.ARISE_CONFIG && window.ARISE_CONFIG.API_BASE_URL) || "";

  const state = {
    backendOnline: false,
    countries: window.ARISE_FALLBACK_DATA.countries,
    listings: [],
    selectedRegion: {
      countryCode: "IN",
      countryName: "India",
      cityId: "in-bengaluru",
      cityName: "Bengaluru",
      dialCode: "+91",
      currencyCode: "INR",
      currencySymbol: "₹",
    },
    filters: {
      listingType: "ALL",
      q: "",
      maxPrice: "",
      wishlistOnly: false,
    },
    user: null,
    token: localStorage.getItem(STORAGE_TOKEN_KEY) || null,
    auth: {
      userType: "TENANT_BUYER",
      mode: "signup",
      channel: "gmail",
      challengeId: null,
      demoOtp: null,
      cooldown: 0,
      cooldownTimer: null,
    },
    pendingAction: null,
    activeHubListing: null,
    notifications: [],
    creditPlans: [
      { id: "starter", name: "Starter Pack", credits: 5, priceDisplay: "$4 / ₹299", badge: "Popular" },
      { id: "plus", name: "Plus Pack", credits: 15, priceDisplay: "$9 / ₹699", badge: "Best Value" },
      { id: "pro", name: "Pro Relocator", credits: 35, priceDisplay: "$18 / ₹1,399", badge: "Priority" },
    ],
  };

  // DOM helpers
  const $ = (id) => document.getElementById(id);

  function showToast(message) {
    const el = $("toast");
    el.textContent = message;
    el.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.add("hidden"), 4200);
  }

  function escapeHtml(text) {
    return String(text ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatNumber(num, countryCode) {
    try {
      const locale = countryCode === "IN" ? "en-IN" : "en-US";
      return new Intl.NumberFormat(locale).format(num);
    } catch {
      return String(num);
    }
  }

  async function apiFetch(path, options = {}) {
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    };
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }
    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  function resolveClientRegion(countryCode, cityId) {
    const country = state.countries.find((c) => c.code === countryCode);
    if (!country) return null;
    const city = country.cities.find((ct) => ct.id === cityId) || country.cities[0];
    if (!city) return null;
    return {
      countryCode: country.code,
      countryName: country.name,
      cityId: city.id,
      cityName: city.name,
      dialCode: country.dialCode,
      currencyCode: country.currencyCode,
      currencySymbol: country.currencySymbol,
    };
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    const toRad = (d) => (d * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function findNearestClientRegion(lat, lng) {
    let best = null;
    let bestDist = Infinity;
    for (const country of state.countries) {
      for (const city of country.cities) {
        const dist = haversineKm(lat, lng, city.lat, city.lng);
        if (dist < bestDist) {
          bestDist = dist;
          best = {
            ...resolveClientRegion(country.code, city.id),
            distanceKm: Math.round(dist * 10) / 10,
          };
        }
      }
    }
    return best;
  }

  function populateRegionSelects() {
    const countrySel = $("select-country");
    const citySel = $("select-city");

    countrySel.innerHTML = state.countries
      .map(
        (c) =>
          `<option value="${c.code}" ${
            c.code === state.selectedRegion.countryCode ? "selected" : ""
          }>${c.flag} ${escapeHtml(c.name)} (${c.currencyCode})</option>`
      )
      .join("");

    const activeCountry =
      state.countries.find((c) => c.code === state.selectedRegion.countryCode) ||
      state.countries[0];

    citySel.innerHTML = activeCountry.cities
      .map(
        (ct) =>
          `<option value="${ct.id}" ${
            ct.id === state.selectedRegion.cityId ? "selected" : ""
          }>${escapeHtml(ct.name)} — ${escapeHtml(ct.regionLabel)}</option>`
      )
      .join("");

    $("auth-dial-code").textContent = state.selectedRegion.dialCode;
    $("auth-region-pill").textContent = `📍 ${state.selectedRegion.cityName}, ${state.selectedRegion.countryName}`;
    $("post-region-label").textContent = `${state.selectedRegion.cityName}, ${state.selectedRegion.countryName}`;
  }

  function setLocationBanner(headline, subtext, isDetected = false) {
    $("location-headline").textContent = headline;
    $("location-subtext").textContent = subtext;
    $("loc-dot").classList.toggle("active", isDetected);
  }

  async function selectRegion(countryCode, cityId, sourceLabel = null) {
    const resolved = resolveClientRegion(countryCode, cityId);
    if (!resolved) return;
    state.selectedRegion = resolved;
    localStorage.setItem(STORAGE_REGION_KEY, JSON.stringify(resolved));
    populateRegionSelects();

    if (sourceLabel) {
      setLocationBanner(
        `${resolved.cityName}, ${resolved.countryName}`,
        sourceLabel,
        true
      );
    } else {
      setLocationBanner(
        `${resolved.cityName}, ${resolved.countryName}`,
        "Showing verified listings in your selected area.",
        true
      );
    }

    if (state.user && state.backendOnline) {
      await apiFetch("/api/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          countryCode: resolved.countryCode,
          cityId: resolved.cityId,
        }),
      }).catch(() => null);
    }

    await loadListings();
  }

  async function detectDeviceLocation(silentIfDenied = false) {
    if (!("geolocation" in navigator)) {
      if (!silentIfDenied) {
        showToast("Device geolocation is not supported in this browser. Pick your city manually.");
      }
      setLocationBanner(
        `${state.selectedRegion.cityName}, ${state.selectedRegion.countryName}`,
        "Browser geolocation unavailable. Choose country and city below.",
        false
      );
      return;
    }

    setLocationBanner(
      "Requesting device location...",
      "Allow location access in your browser to see homes near you.",
      false
    );

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        let matched = null;

        if (state.backendOnline) {
          try {
            const res = await apiFetch(
              `/api/regions/locate?lat=${encodeURIComponent(latitude)}&lng=${encodeURIComponent(longitude)}`
            );
            if (res.ok && res.data.region) {
              matched = res.data.region;
            }
          } catch {
            // Fall back to client match
          }
        }

        if (!matched) {
          matched = findNearestClientRegion(latitude, longitude);
        }

        if (matched) {
          await selectRegion(
            matched.countryCode,
            matched.cityId,
            `Detected via device GPS (~${matched.distanceKm} km from city hub)`
          );
          showToast(`Location matched: ${matched.cityName}, ${matched.countryName}`);
        }
      },
      (err) => {
        if (!silentIfDenied) {
          const msg =
            err.code === 1
              ? "Location permission denied. You can choose your Country & City manually."
              : "Could not read device location. Using selected area instead.";
          showToast(msg);
        }
        setLocationBanner(
          `${state.selectedRegion.cityName}, ${state.selectedRegion.countryName}`,
          "Showing listings in selected area (grant GPS access anytime above).",
          false
        );
      },
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 300000 }
    );
  }

  async function loadListings() {
    const params = new URLSearchParams({
      cityId: state.selectedRegion.cityId,
      countryCode: state.selectedRegion.countryCode,
      listingType: state.filters.listingType,
    });
    if (state.filters.q) params.set("q", state.filters.q);
    if (state.filters.maxPrice) params.set("maxPrice", state.filters.maxPrice);

    let items = [];
    if (state.backendOnline) {
      try {
        const res = await apiFetch(`/api/listings?${params.toString()}`);
        if (res.ok && Array.isArray(res.data.listings)) {
          items = res.data.listings;
        }
      } catch {
        // Fallback below
      }
    }

    if (!state.backendOnline) {
      const all = [
        ...JSON.parse(localStorage.getItem("arise_demo_listings_v1") || "[]"),
        ...window.ARISE_FALLBACK_DATA.listings,
      ];
      const q = state.filters.q.trim().toLowerCase();
      const max = Number(state.filters.maxPrice);
      items = all.filter((item) => {
        if (item.cityId !== state.selectedRegion.cityId) return false;
        if (state.filters.listingType !== "ALL" && item.listingType !== state.filters.listingType)
          return false;
        if (Number.isFinite(max) && max > 0 && item.price > max) return false;
        if (q) {
          const hay = `${item.title} ${item.neighborhood} ${item.amenities.join(" ")}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      if (items.length === 0) {
        items = all.filter(
          (item) =>
            item.countryCode === state.selectedRegion.countryCode &&
            (state.filters.listingType === "ALL" || item.listingType === state.filters.listingType)
        );
      }
    }

    if (state.filters.wishlistOnly) {
      const savedIds = state.user?.wishlistIds || [];
      items = items.filter((it) => savedIds.includes(it.id));
    }

    state.listings = items;
    renderListings();
  }

  function renderListings() {
    const grid = $("listings-grid");
    $("listings-heading").textContent = `Verified Homes in ${state.selectedRegion.cityName}, ${state.selectedRegion.countryName}`;
    $("listings-count-text").textContent = `${state.listings.length} verified ${
      state.listings.length === 1 ? "property" : "properties"
    } matching your area & filters`;

    if (state.listings.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <h3>No matching properties found</h3>
          <p class="muted">Try clearing your budget/search filter or switch to another nearby city.</p>
        </div>
      `;
      return;
    }

    const savedIds = state.user?.wishlistIds || [];
    const unlockedIds = state.user?.unlockedListingIds || [];

    grid.innerHTML = state.listings
      .map((item) => {
        const isSaved = savedIds.includes(item.id);
        const isUnlocked = unlockedIds.includes(item.id);
        const isSale = item.listingType === "SALE";
        const priceFormatted = `${escapeHtml(item.currencySymbol)}${formatNumber(
          item.price,
          item.countryCode
        )}`;

        return `
          <article class="property-card">
            <div class="property-cover ${isSale ? "sale" : ""}">
              <div class="cover-top">
                <span class="badge-verified">✓ Verified Listing</span>
                <span class="badge-type">${isSale ? "For Sale" : "For Rent"}</span>
              </div>
              <div class="cover-price">
                ${priceFormatted}<small>${escapeHtml(item.priceSuffix || "")}</small>
              </div>
            </div>

            <div class="property-body">
              <h3>${escapeHtml(item.title)}</h3>
              <p class="property-loc">📍 ${escapeHtml(item.neighborhood)}, ${escapeHtml(
          item.cityName
        )}</p>

              <div class="property-specs">
                <span>${item.bedrooms} Beds</span>
                <span>${item.bathrooms} Baths</span>
                <span>${item.areaSqft} sqft</span>
                <span>${escapeHtml(item.furnished)}</span>
              </div>

              <div class="amenities-row">
                ${item.amenities
                  .slice(0, 3)
                  .map((a) => `<span class="amenity-chip">${escapeHtml(a)}</span>`)
                  .join("")}
              </div>

              <div class="property-actions">
                <button
                  type="button"
                  class="wishlist-btn ${isSaved ? "saved" : ""}"
                  data-wishlist-id="${escapeHtml(item.id)}"
                  aria-label="Save to wishlist"
                  title="Save to wishlist"
                >
                  ${isSaved ? "♥" : "♡"}
                </button>
                <button
                  type="button"
                  class="btn ${isUnlocked ? "btn-outline" : "btn-primary"} btn-sm btn-full"
                  data-contact-id="${escapeHtml(item.id)}"
                >
                  ${
                    isUnlocked
                      ? `✓ Owner Contact Unlocked (${escapeHtml(item.ownerName)})`
                      : "Contact Owner (1 Credit)"
                  }
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function renderUserUI() {
    const headerArea = $("user-header-area");
    const card = $("account-status-card");
    const notifBtn = $("btn-notifications");

    if (!state.user) {
      headerArea.innerHTML = `<button type="button" id="btn-open-auth" class="btn btn-amber">Login / Sign Up</button>`;
      $("btn-open-auth").addEventListener("click", () => openAuthModal());
      card.classList.add("hidden");
      notifBtn?.classList.add("hidden");
      return;
    }

    const roleLabel =
      state.user.activeUserType === "OWNER" ? "Property Owner" : "Tenant / Buyer";

    headerArea.innerHTML = `
      <span class="pill pill-subtle">${escapeHtml(state.user.fullName)} • ${roleLabel}</span>
    `;

    card.classList.remove("hidden");
    notifBtn?.classList.remove("hidden");
    $("sidebar-user-name").textContent = state.user.fullName;
    $("sidebar-user-meta").textContent = `${roleLabel} • ${
      state.user.email || state.user.phone || ""
    }`;
    $("sidebar-credits").textContent = String(state.user.contactCredits ?? 0);
    $("btn-switch-role").textContent =
      state.user.activeUserType === "OWNER"
        ? "Switch to Tenant / Buyer"
        : "Switch to Property Owner";
    renderNotificationBadge();
  }

  function renderNotificationBadge() {
    const badge = $("notif-badge");
    if (!badge) return;
    const unread = state.notifications.filter((n) => !n.read).length;
    if (unread > 0) {
      badge.textContent = String(unread);
      badge.classList.remove("hidden");
    } else {
      badge.classList.add("hidden");
    }
  }

  async function loadNotifications() {
    if (!state.user) return;
    if (state.backendOnline) {
      const res = await apiFetch("/api/notifications").catch(() => null);
      if (res?.ok && Array.isArray(res.data.notifications)) {
        state.notifications = res.data.notifications;
      }
    } else {
      state.notifications = JSON.parse(
        localStorage.getItem(`arise_demo_notifs_${state.user.id}`) || "[]"
      );
    }
    renderNotificationBadge();
  }

  function pushDemoNotification(title, body) {
    if (!state.user || state.backendOnline) return;
    const item = {
      id: `notif_${Date.now()}`,
      title,
      body,
      read: false,
      createdAt: new Date().toISOString(),
    };
    state.notifications = [item, ...state.notifications].slice(0, 20);
    localStorage.setItem(
      `arise_demo_notifs_${state.user.id}`,
      JSON.stringify(state.notifications)
    );
    renderNotificationBadge();
  }

  // Auth Modal Controls
  function openAuthModal(pendingAction = null) {
    state.pendingAction = pendingAction;
    $("auth-region-pill").textContent = `📍 ${state.selectedRegion.cityName}, ${state.selectedRegion.countryName}`;
    $("auth-dial-code").textContent = state.selectedRegion.dialCode;
    $("auth-modal").classList.remove("hidden");
  }

  function closeAuthModal() {
    $("auth-modal").classList.add("hidden");
  }

  function setAuthRole(role) {
    state.auth.userType = role;
    document.querySelectorAll(".role-option").forEach((el) => {
      el.classList.toggle("active", el.dataset.role === role);
    });
  }

  function setAuthMode(mode) {
    state.auth.mode = mode;
    document.querySelectorAll(".mode-tab").forEach((el) => {
      el.classList.toggle("active", el.dataset.mode === mode);
    });
    $("fullname-field").classList.toggle("hidden", mode !== "signup");
    $("auth-form-error").classList.add("hidden");
  }

  function setAuthChannel(channel) {
    state.auth.channel = channel;
    document.querySelectorAll(".channel-btn").forEach((el) => {
      el.classList.toggle("active", el.dataset.channel === channel);
    });
    $("gmail-field").classList.toggle("hidden", channel !== "gmail");
    $("phone-field").classList.toggle("hidden", channel !== "phone");
    $("auth-form-error").classList.add("hidden");
  }

  function showAuthStep(stepName) {
    $("auth-step-form").classList.toggle("hidden", stepName !== "form");
    $("auth-step-otp").classList.toggle("hidden", stepName !== "otp");
  }

  function startCooldown(seconds) {
    state.auth.cooldown = seconds;
    clearInterval(state.auth.cooldownTimer);
    const btn = $("btn-resend-otp");
    const updateLabel = () => {
      if (state.auth.cooldown <= 0) {
        btn.disabled = false;
        btn.textContent = "Resend OTP";
        clearInterval(state.auth.cooldownTimer);
      } else {
        btn.disabled = true;
        btn.textContent = `Resend OTP in ${state.auth.cooldown}s`;
      }
    };
    updateLabel();
    state.auth.cooldownTimer = setInterval(() => {
      state.auth.cooldown -= 1;
      updateLabel();
    }, 1000);
  }

  async function handleRequestOtp(e) {
    if (e) e.preventDefault();
    const errEl = $("auth-form-error");
    errEl.classList.add("hidden");

    const fullName = $("auth-fullname").value.trim();
    const identifier =
      state.auth.channel === "gmail"
        ? $("auth-gmail").value.trim()
        : $("auth-phone").value.trim();

    if (state.auth.mode === "signup" && fullName.length < 2) {
      errEl.textContent = "Please enter your full name to sign up.";
      errEl.classList.remove("hidden");
      return;
    }

    if (!identifier) {
      errEl.textContent =
        state.auth.channel === "gmail"
          ? "Please enter your Gmail address."
          : "Please enter your phone number.";
      errEl.classList.remove("hidden");
      return;
    }

    const sendBtn = $("btn-send-otp");
    sendBtn.disabled = true;
    sendBtn.textContent = "Sending OTP...";

    try {
      if (state.backendOnline) {
        const res = await apiFetch("/api/auth/request-otp", {
          method: "POST",
          body: JSON.stringify({
            channel: state.auth.channel,
            identifier,
            userType: state.auth.userType,
            mode: state.auth.mode,
            fullName: state.auth.mode === "signup" ? fullName : undefined,
            countryCode: state.selectedRegion.countryCode,
            cityId: state.selectedRegion.cityId,
          }),
        });

        if (!res.ok) {
          errEl.textContent = res.data.error || "Unable to send OTP.";
          errEl.classList.remove("hidden");
          return;
        }

        state.auth.challengeId = res.data.challengeId;
        state.auth.demoOtp = res.data.devOtpPreview || null;
        $("otp-target-masked").textContent = res.data.maskedIdentifier;
        startCooldown(res.data.resendAfterSeconds || 30);
      } else {
        // Static GitHub Pages preview mode fallback
        const demoCode = String(Math.floor(100000 + Math.random() * 900000));
        state.auth.challengeId = `demo_${Date.now()}`;
        state.auth.demoOtp = demoCode;
        const normalized =
          state.auth.channel === "gmail"
            ? identifier.toLowerCase()
            : identifier.startsWith("+")
            ? identifier
            : `${state.selectedRegion.dialCode}${identifier.replace(/^0+/, "")}`;
        $("otp-target-masked").textContent = normalized;
        state.auth.pendingDemoUser = {
          id: `usr_demo_${Date.now()}`,
          fullName: fullName || "Arise Member",
          email: state.auth.channel === "gmail" ? normalized : null,
          phone: state.auth.channel === "phone" ? normalized : null,
          activeUserType: state.auth.userType,
          roles: [state.auth.userType],
          countryCode: state.selectedRegion.countryCode,
          countryName: state.selectedRegion.countryName,
          cityId: state.selectedRegion.cityId,
          cityName: state.selectedRegion.cityName,
          contactCredits: state.auth.userType === "TENANT_BUYER" ? 3 : 0,
          wishlistIds: [],
          unlockedListingIds: [],
        };
        startCooldown(30);
      }

      if (state.auth.demoOtp) {
        $("demo-otp-value").textContent = state.auth.demoOtp;
        $("demo-otp-banner").classList.remove("hidden");
      } else {
        $("demo-otp-banner").classList.add("hidden");
      }

      document.querySelectorAll(".otp-digit").forEach((inp) => {
        inp.value = "";
      });
      $("auth-otp-error").classList.add("hidden");
      showAuthStep("otp");
      document.querySelector(".otp-digit")?.focus();
    } finally {
      sendBtn.disabled = false;
      sendBtn.textContent = "Send Verification OTP";
    }
  }

  async function handleVerifyOtp() {
    const errEl = $("auth-otp-error");
    errEl.classList.add("hidden");
    const code = Array.from(document.querySelectorAll(".otp-digit"))
      .map((i) => i.value.trim())
      .join("");

    if (!/^\d{6}$/.test(code)) {
      errEl.textContent = "Please enter all 6 digits of your OTP.";
      errEl.classList.remove("hidden");
      return;
    }

    const verifyBtn = $("btn-verify-otp");
    verifyBtn.disabled = true;
    verifyBtn.textContent = "Verifying...";

    try {
      if (state.backendOnline) {
        const res = await apiFetch("/api/auth/verify-otp", {
          method: "POST",
          body: JSON.stringify({
            challengeId: state.auth.challengeId,
            code,
          }),
        });
        if (!res.ok) {
          errEl.textContent = res.data.error || "Invalid OTP code.";
          errEl.classList.remove("hidden");
          return;
        }
        state.token = res.data.token;
        localStorage.setItem(STORAGE_TOKEN_KEY, state.token);
        state.user = res.data.user;
      } else {
        if (code !== state.auth.demoOtp) {
          errEl.textContent = "Incorrect OTP code. Check the preview code above.";
          errEl.classList.remove("hidden");
          return;
        }
        state.user = state.auth.pendingDemoUser;
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(state.user));
      }

      closeAuthModal();
      showAuthStep("form");
      await loadNotifications();
      renderUserUI();
      renderListings();
      showToast(`Welcome, ${state.user.fullName}! Verified successfully.`);

      if (typeof state.pendingAction === "function") {
        const fn = state.pendingAction;
        state.pendingAction = null;
        await fn();
      }
    } finally {
      verifyBtn.disabled = false;
      verifyBtn.textContent = "Verify & Continue";
    }
  }

  async function handleToggleWishlist(listingId) {
    if (!state.user) {
      openAuthModal(() => handleToggleWishlist(listingId));
      return;
    }

    if (state.backendOnline) {
      const res = await apiFetch("/api/wishlist/toggle", {
        method: "POST",
        body: JSON.stringify({ listingId }),
      });
      if (res.ok) {
        state.user.wishlistIds = res.data.wishlistIds;
        showToast(res.data.saved ? "Saved to Wishlist!" : "Removed from Wishlist.");
      }
    } else {
      const list = state.user.wishlistIds || [];
      const exists = list.includes(listingId);
      state.user.wishlistIds = exists
        ? list.filter((id) => id !== listingId)
        : [...list, listingId];
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(state.user));
      showToast(exists ? "Removed from Wishlist." : "Saved to Wishlist!");
    }
    renderListings();
  }

  async function handleUnlockContact(listingId) {
    if (!state.user) {
      openAuthModal(() => handleUnlockContact(listingId));
      return;
    }

    const listing = state.listings.find((l) => l.id === listingId);
    const alreadyUnlocked = (state.user.unlockedListingIds || []).includes(listingId);
    if (alreadyUnlocked && listing) {
      await openPropertyHub(listing);
      return;
    }

    if (state.backendOnline) {
      const res = await apiFetch("/api/contacts/unlock", {
        method: "POST",
        body: JSON.stringify({ listingId }),
      });
      if (!res.ok) {
        if (res.status === 402 || res.data.code === "INSUFFICIENT_CREDITS") {
          openCreditsModal();
        }
        showToast(res.data.error || "Unable to unlock owner contact.");
        return;
      }
      state.user.contactCredits = res.data.contactCredits;
      state.user.unlockedListingIds = res.data.unlockedListingIds;
      await loadNotifications();
      showToast(
        res.data.alreadyUnlocked
          ? "Owner contact already unlocked — ready to chat!"
          : `1 credit used. Remaining credits: ${res.data.contactCredits}`
      );
    } else {
      const unlocked = state.user.unlockedListingIds || [];
      if (!unlocked.includes(listingId)) {
        if ((state.user.contactCredits || 0) < 1) {
          openCreditsModal();
          showToast("0 contact credits remaining. Choose a Contact Plan.");
          return;
        }
        state.user.contactCredits -= 1;
        state.user.unlockedListingIds = [...unlocked, listingId];
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(state.user));
        pushDemoNotification(
          "Owner Contact Unlocked",
          `Unlocked contact for ${listing?.title || listingId}.`
        );
      }
      showToast("Owner-approved contact unlocked! Chat & visit scheduling ready.");
    }

    renderUserUI();
    renderListings();
    if (listing) {
      await openPropertyHub(listing);
    }
  }

  // Property Hub Modal (Chat, Visit Scheduling, Agreement)
  function switchHubTab(tabName) {
    document.querySelectorAll(".hub-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.hubTab === tabName);
    });
    $("hub-panel-chat").classList.toggle("hidden", tabName !== "chat");
    $("hub-panel-visit").classList.toggle("hidden", tabName !== "visit");
    $("hub-panel-agreement").classList.toggle("hidden", tabName !== "agreement");
  }

  async function openPropertyHub(listing) {
    state.activeHubListing = listing;
    $("hub-owner-pill").textContent = `✓ Owner: ${listing.ownerName}`;
    $("hub-modal-title").textContent = listing.title;
    $("hub-modal-subtitle").textContent = `${listing.neighborhood}, ${listing.cityName} • ${listing.currencySymbol}${formatNumber(listing.price, listing.countryCode)}${listing.priceSuffix || ""}`;
    switchHubTab("chat");
    $("property-hub-modal").classList.remove("hidden");
    await Promise.all([loadHubMessages(), loadHubVisits(), loadHubAgreements()]);
  }

  function renderChatMessages(messages) {
    const thread = $("chat-thread");
    if (!messages.length) {
      thread.innerHTML = `<p class="muted" style="margin:0;text-align:center;">Start a conversation with ${escapeHtml(
        state.activeHubListing?.ownerName || "the owner"
      )}.</p>`;
      return;
    }
    thread.innerHTML = messages
      .map(
        (m) => `
      <div class="chat-bubble ${m.senderRole === "OWNER" ? "owner" : "seeker"}">
        <small>${escapeHtml(m.senderName)}</small>
        <div>${escapeHtml(m.text)}</div>
      </div>`
      )
      .join("");
    thread.scrollTop = thread.scrollHeight;
  }

  async function loadHubMessages() {
    if (!state.activeHubListing) return;
    const id = state.activeHubListing.id;
    let messages = [];
    if (state.backendOnline) {
      const res = await apiFetch(`/api/listings/${encodeURIComponent(id)}/messages`).catch(() => null);
      if (res?.ok) messages = res.data.messages || [];
    } else {
      messages = JSON.parse(
        localStorage.getItem(`arise_demo_msgs_${state.user.id}_${id}`) || "[]"
      );
    }
    renderChatMessages(messages);
  }

  async function handleSendChat(e) {
    e.preventDefault();
    if (!state.activeHubListing) return;
    const input = $("chat-input");
    const text = input.value.trim();
    if (!text) return;
    const id = state.activeHubListing.id;

    if (state.backendOnline) {
      const res = await apiFetch(`/api/listings/${encodeURIComponent(id)}/messages`, {
        method: "POST",
        body: JSON.stringify({ text }),
      });
      if (!res.ok) {
        showToast(res.data.error || "Could not send message.");
        return;
      }
      renderChatMessages(res.data.messages || []);
    } else {
      const key = `arise_demo_msgs_${state.user.id}_${id}`;
      const existing = JSON.parse(localStorage.getItem(key) || "[]");
      existing.push({
        senderName: state.user.fullName,
        senderRole: "SEEKER",
        text,
      });
      if (existing.length === 1) {
        existing.push({
          senderName: state.activeHubListing.ownerName,
          senderRole: "OWNER",
          text: `Hi ${state.user.fullName}, thanks for reaching out! Feel free to schedule a visit or ask questions.`,
        });
      }
      localStorage.setItem(key, JSON.stringify(existing));
      renderChatMessages(existing);
    }
    input.value = "";
  }

  async function loadHubVisits() {
    if (!state.activeHubListing) return;
    let visits = [];
    if (state.backendOnline) {
      const res = await apiFetch("/api/visits").catch(() => null);
      if (res?.ok) visits = res.data.visits || [];
    } else {
      visits = JSON.parse(localStorage.getItem(`arise_demo_visits_${state.user.id}`) || "[]");
    }
    const scoped = visits.filter((v) => v.listingId === state.activeHubListing.id);
    $("visit-list").innerHTML = scoped
      .map(
        (v) => `
      <div class="sub-item">
        <strong>${v.visitType === "VIDEO_TOUR" ? "📹 Video Tour" : "🏠 In-Person Visit"} • ${escapeHtml(v.status)}</strong>
        <div>${escapeHtml(v.date)} at ${escapeHtml(v.timeSlot)}</div>
        ${v.notes ? `<div class="muted">${escapeHtml(v.notes)}</div>` : ""}
      </div>`
      )
      .join("");
  }

  async function handleScheduleVisit(e) {
    e.preventDefault();
    if (!state.activeHubListing) return;
    const payload = {
      listingId: state.activeHubListing.id,
      date: $("visit-date").value,
      timeSlot: $("visit-slot").value,
      visitType: $("visit-type").value,
      notes: $("visit-notes").value.trim(),
    };
    if (state.backendOnline) {
      const res = await apiFetch("/api/visits", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        showToast(res.data.error || "Could not schedule visit.");
        return;
      }
      await loadNotifications();
    } else {
      const key = `arise_demo_visits_${state.user.id}`;
      const existing = JSON.parse(localStorage.getItem(key) || "[]");
      existing.unshift({ ...payload, status: "CONFIRMED" });
      localStorage.setItem(key, JSON.stringify(existing));
      pushDemoNotification("Property Visit Scheduled", `${payload.date} (${payload.timeSlot})`);
    }
    $("visit-notes").value = "";
    showToast("Property visit confirmed!");
    await loadHubVisits();
  }

  async function loadHubAgreements() {
    if (!state.activeHubListing) return;
    let agreements = [];
    if (state.backendOnline) {
      const res = await apiFetch("/api/agreements").catch(() => null);
      if (res?.ok) agreements = res.data.agreements || [];
    } else {
      agreements = JSON.parse(
        localStorage.getItem(`arise_demo_agreements_${state.user.id}`) || "[]"
      );
    }
    const scoped = agreements.filter((a) => a.listingId === state.activeHubListing.id);
    $("agreement-list").innerHTML = scoped
      .map(
        (a) => `
      <div class="sub-item">
        <strong>🔒 ${a.agreementType === "SALE" ? "Sale" : "Rental"} Agreement Draft (${escapeHtml(a.status)})</strong>
        <div>Start: ${escapeHtml(a.moveInDate)} • Term: ${a.durationMonths} months</div>
        <div>Parties: ${escapeHtml(state.user.fullName)} & ${escapeHtml(a.ownerName)}</div>
      </div>`
      )
      .join("");
  }

  async function handleCreateAgreement(e) {
    e.preventDefault();
    if (!state.activeHubListing) return;
    const payload = {
      listingId: state.activeHubListing.id,
      moveInDate: $("agreement-date").value,
      durationMonths: Number($("agreement-months").value),
      notes: $("agreement-notes").value.trim(),
    };
    if (state.backendOnline) {
      const res = await apiFetch("/api/agreements", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        showToast(res.data.error || "Could not generate agreement.");
        return;
      }
      await loadNotifications();
    } else {
      const key = `arise_demo_agreements_${state.user.id}`;
      const existing = JSON.parse(localStorage.getItem(key) || "[]");
      existing.unshift({
        ...payload,
        ownerName: state.activeHubListing.ownerName,
        agreementType: state.activeHubListing.listingType,
        status: "DRAFT_READY",
      });
      localStorage.setItem(key, JSON.stringify(existing));
      pushDemoNotification("Agreement Draft Ready", state.activeHubListing.title);
    }
    $("agreement-notes").value = "";
    showToast("Secure agreement draft generated!");
    await loadHubAgreements();
  }

  // Contact Credits Modal
  async function openCreditsModal() {
    if (state.backendOnline) {
      const res = await apiFetch("/api/credits/plans").catch(() => null);
      if (res?.ok && Array.isArray(res.data.plans)) {
        state.creditPlans = res.data.plans;
      }
    }
    $("credit-plans-grid").innerHTML = state.creditPlans
      .map(
        (p) => `
      <div class="plan-card">
        <span class="badge-verified" style="align-self:center;">${escapeHtml(p.badge)}</span>
        <h3>${escapeHtml(p.name)}</h3>
        <div class="plan-price">${p.credits} Credits</div>
        <div class="muted">${escapeHtml(p.priceDisplay)}</div>
        <button type="button" class="btn btn-primary btn-sm" data-buy-plan="${escapeHtml(p.id)}">
          Add ${p.credits} Credits
        </button>
      </div>`
      )
      .join("");
    $("credits-modal").classList.remove("hidden");
  }

  async function handleBuyPlan(planId) {
    const plan = state.creditPlans.find((p) => p.id === planId);
    if (!plan || !state.user) return;
    if (state.backendOnline) {
      const res = await apiFetch("/api/credits/purchase", {
        method: "POST",
        body: JSON.stringify({ planId }),
      });
      if (!res.ok) {
        showToast(res.data.error || "Unable to add credits.");
        return;
      }
      state.user = res.data.user;
      await loadNotifications();
    } else {
      state.user.contactCredits = (state.user.contactCredits || 0) + plan.credits;
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(state.user));
      pushDemoNotification("Contact Credits Added", `Added ${plan.credits} credits (${plan.name}).`);
    }
    $("credits-modal").classList.add("hidden");
    renderUserUI();
    showToast(`Added ${plan.credits} credits! New balance: ${state.user.contactCredits}`);
  }

  // Notifications Modal
  async function openNotificationsModal() {
    await loadNotifications();
    const list = $("notifications-list");
    if (!state.notifications.length) {
      list.innerHTML = `<p class="muted" style="text-align:center;">No notifications yet.</p>`;
    } else {
      list.innerHTML = state.notifications
        .map(
          (n) => `
        <div class="notif-item ${n.read ? "" : "unread"}">
          <strong>${escapeHtml(n.title)}</strong>
          <div>${escapeHtml(n.body)}</div>
        </div>`
        )
        .join("");
    }
    $("notifications-modal").classList.remove("hidden");
    if (state.backendOnline) {
      await apiFetch("/api/notifications/read", { method: "POST" }).catch(() => null);
      state.notifications = state.notifications.map((n) => ({ ...n, read: true }));
    } else if (state.user) {
      state.notifications = state.notifications.map((n) => ({ ...n, read: true }));
      localStorage.setItem(
        `arise_demo_notifs_${state.user.id}`,
        JSON.stringify(state.notifications)
      );
    }
    renderNotificationBadge();
  }

  async function handlePublishListing(e) {
    e.preventDefault();
    const errEl = $("post-error");
    errEl.classList.add("hidden");

    const payload = {
      title: $("post-title").value.trim(),
      neighborhood: $("post-neighborhood").value.trim(),
      listingType: $("post-type").value,
      price: Number($("post-price").value),
      bedrooms: Number($("post-beds").value),
      bathrooms: Number($("post-baths").value),
      areaSqft: Number($("post-sqft").value),
      furnished: $("post-furnished")?.value || "Semi-Furnished",
      countryCode: state.selectedRegion.countryCode,
      cityId: state.selectedRegion.cityId,
    };

    if (state.backendOnline) {
      const res = await apiFetch("/api/listings", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        errEl.textContent = res.data.error || "Could not publish listing.";
        errEl.classList.remove("hidden");
        return;
      }
    } else {
      const existing = JSON.parse(localStorage.getItem("arise_demo_listings_v1") || "[]");
      existing.unshift({
        id: `prop_demo_${Date.now()}`,
        ...payload,
        cityName: state.selectedRegion.cityName,
        currencySymbol: state.selectedRegion.currencySymbol,
        priceSuffix: payload.listingType === "RENT" ? "/mo" : "",
        furnished: "Semi-Furnished",
        amenities: ["Verified Listing", "Owner Direct"],
        ownerName: state.user?.fullName || "Owner",
        verified: true,
      });
      localStorage.setItem("arise_demo_listings_v1", JSON.stringify(existing));
    }

    $("post-modal").classList.add("hidden");
    $("post-property-form").reset();
    showToast("Property published in your area!");
    await loadListings();
  }

  function wireEvents() {
    $("btn-detect-location").addEventListener("click", () => detectDeviceLocation(false));

    $("select-country").addEventListener("change", (e) => {
      const country = state.countries.find((c) => c.code === e.target.value);
      if (country && country.cities[0]) {
        selectRegion(country.code, country.cities[0].id);
      }
    });

    $("select-city").addEventListener("change", (e) => {
      selectRegion($("select-country").value, e.target.value);
    });

    document.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.filters.listingType = btn.dataset.type;
        loadListings();
      });
    });

    $("filter-search").addEventListener("input", (e) => {
      state.filters.q = e.target.value;
      loadListings();
    });

    $("filter-max-price").addEventListener("input", (e) => {
      state.filters.maxPrice = e.target.value;
      loadListings();
    });

    $("btn-wishlist-filter").addEventListener("click", (e) => {
      state.filters.wishlistOnly = !state.filters.wishlistOnly;
      e.currentTarget.classList.toggle("active", state.filters.wishlistOnly);
      loadListings();
    });

    $("listings-grid").addEventListener("click", (e) => {
      const wishBtn = e.target.closest("[data-wishlist-id]");
      if (wishBtn) {
        handleToggleWishlist(wishBtn.dataset.wishlistId);
        return;
      }
      const contactBtn = e.target.closest("[data-contact-id]");
      if (contactBtn) {
        handleUnlockContact(contactBtn.dataset.contactId);
      }
    });

    $("btn-list-property").addEventListener("click", () => {
      if (!state.user) {
        setAuthRole("OWNER");
        openAuthModal(() => $("post-modal").classList.remove("hidden"));
        return;
      }
      if (state.user.activeUserType !== "OWNER") {
        showToast("Switch role to Property Owner in the sidebar to list a property.");
        return;
      }
      $("post-modal").classList.remove("hidden");
    });

    $("btn-close-post").addEventListener("click", () => $("post-modal").classList.add("hidden"));
    $("post-property-form").addEventListener("submit", handlePublishListing);

    // Property Hub Modal Events
    $("btn-close-hub").addEventListener("click", () => $("property-hub-modal").classList.add("hidden"));
    document.querySelectorAll(".hub-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchHubTab(btn.dataset.hubTab));
    });
    $("chat-form").addEventListener("submit", handleSendChat);
    $("visit-form").addEventListener("submit", handleScheduleVisit);
    $("agreement-form").addEventListener("submit", handleCreateAgreement);

    // Credits Modal Events
    $("btn-buy-credits").addEventListener("click", openCreditsModal);
    $("btn-close-credits").addEventListener("click", () => $("credits-modal").classList.add("hidden"));
    $("credit-plans-grid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-buy-plan]");
      if (btn) handleBuyPlan(btn.dataset.buyPlan);
    });

    // Notifications Modal Events
    $("btn-notifications").addEventListener("click", openNotificationsModal);
    $("btn-close-notifications").addEventListener("click", () =>
      $("notifications-modal").classList.add("hidden")
    );

    // Auth Modal Events
    $("btn-close-auth").addEventListener("click", closeAuthModal);
    $("btn-browse-first").addEventListener("click", closeAuthModal);

    document.querySelectorAll(".role-option").forEach((btn) => {
      btn.addEventListener("click", () => setAuthRole(btn.dataset.role));
    });
    document.querySelectorAll(".mode-tab").forEach((btn) => {
      btn.addEventListener("click", () => setAuthMode(btn.dataset.mode));
    });
    document.querySelectorAll(".channel-btn").forEach((btn) => {
      btn.addEventListener("click", () => setAuthChannel(btn.dataset.channel));
    });

    $("auth-request-form").addEventListener("submit", handleRequestOtp);
    $("btn-verify-otp").addEventListener("click", handleVerifyOtp);
    $("btn-edit-contact").addEventListener("click", () => showAuthStep("form"));
    $("btn-resend-otp").addEventListener("click", () => handleRequestOtp());
    $("btn-autofill-otp").addEventListener("click", () => {
      if (!state.auth.demoOtp) return;
      const digits = state.auth.demoOtp.split("");
      document.querySelectorAll(".otp-digit").forEach((inp, idx) => {
        inp.value = digits[idx] || "";
      });
    });

    // 6-box OTP keyboard/paste UX
    const otpInputs = Array.from(document.querySelectorAll(".otp-digit"));
    otpInputs.forEach((input, idx) => {
      input.addEventListener("input", () => {
        const clean = input.value.replace(/\D/g, "");
        if (clean.length > 1) {
          clean
            .slice(0, 6)
            .split("")
            .forEach((d, i) => {
              if (otpInputs[i]) otpInputs[i].value = d;
            });
          otpInputs[Math.min(5, clean.length - 1)]?.focus();
          return;
        }
        input.value = clean;
        if (clean && idx < 5) otpInputs[idx + 1].focus();
      });

      input.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !input.value && idx > 0) {
          otpInputs[idx - 1].focus();
        }
      });
    });

    $("btn-switch-role").addEventListener("click", async () => {
      if (!state.user) return;
      const nextRole = state.user.activeUserType === "OWNER" ? "TENANT_BUYER" : "OWNER";
      if (state.backendOnline) {
        const res = await apiFetch("/api/auth/me", {
          method: "PATCH",
          body: JSON.stringify({ activeUserType: nextRole }),
        });
        if (res.ok) state.user = res.data.user;
      } else {
        state.user.activeUserType = nextRole;
        if (nextRole === "TENANT_BUYER" && state.user.contactCredits == null) {
          state.user.contactCredits = 3;
        }
        localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(state.user));
      }
      renderUserUI();
      showToast(`Switched role to ${nextRole === "OWNER" ? "Property Owner" : "Tenant / Buyer"}`);
    });

    $("btn-logout").addEventListener("click", async () => {
      if (state.backendOnline) {
        await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => null);
      }
      state.user = null;
      state.token = null;
      localStorage.removeItem(STORAGE_TOKEN_KEY);
      localStorage.removeItem(STORAGE_USER_KEY);
      renderUserUI();
      renderListings();
      showToast("Signed out.");
    });
  }

  async function init() {
    // Load saved region if present
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_REGION_KEY) || "null");
      if (saved && saved.countryCode && saved.cityId) {
        const resolved = resolveClientRegion(saved.countryCode, saved.cityId);
        if (resolved) state.selectedRegion = resolved;
      }
    } catch {
      // Ignore
    }

    // Check backend connectivity
    try {
      const health = await apiFetch("/api/health");
      if (health.ok) {
        state.backendOnline = true;
        const regRes = await apiFetch("/api/regions");
        if (regRes.ok && Array.isArray(regRes.data.countries)) {
          state.countries = regRes.data.countries;
        }
        const meRes = await apiFetch("/api/auth/me");
        if (meRes.ok && meRes.data.authenticated) {
          state.user = meRes.data.user;
        }
      }
    } catch {
      state.backendOnline = false;
    }

    if (!state.backendOnline) {
      try {
        const demoUser = JSON.parse(localStorage.getItem(STORAGE_USER_KEY) || "null");
        if (demoUser) state.user = demoUser;
      } catch {
        // Ignore
      }
    }

    $("connection-pill").textContent = state.backendOnline
      ? "● Live Backend Connected"
      : "● GitHub Static Preview";

    populateRegionSelects();
    await loadNotifications();
    renderUserUI();
    wireEvents();

    // Load listings immediately, then attempt device geolocation access
    await loadListings();
    detectDeviceLocation(true);

    // Pop up Gmail / Phone Login or Sign-Up prompt on first visit if not signed in
    if (!state.user && !sessionStorage.getItem(STORAGE_PROMPTED_KEY)) {
      sessionStorage.setItem(STORAGE_PROMPTED_KEY, "1");
      setTimeout(() => {
        if (!state.user) openAuthModal();
      }, 650);
    }
  }

  init();
})();
