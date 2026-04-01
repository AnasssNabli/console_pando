/**
 * Panddo Affiliate Tracker
 * Lightweight client-side tracking script for affiliate program
 * Version: 1.0.0
 * 
 * Features:
 * - Captures all UTM parameters and affiliate IDs
 * - Generates unique click and device fingerprints
 * - Tracks visits, installs, and active plan conversions
 * - Persists data in localStorage for attribution
 * - Under 5KB minified, no dependencies
 */

(function(window) {
  'use strict';

  // Configuration
  const CONFIG = {
    API_ENDPOINT: 'https://console.panddo.com/api/track',
    STORAGE_PREFIX: 'panddo_aff_',
    CLICK_ID_KEY: 'click_id',
    AFFILIATE_ID_KEY: 'affiliate_id',
    FINGERPRINT_KEY: 'device_fingerprint',
    EXPIRY_DAYS: 30
  };

  // Utility Functions
  const utils = {
    // Generate UUID v4
    generateUUID: function() {
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
      });
    },

    // Get URL parameter
    getURLParam: function(name) {
      const urlParams = new URLSearchParams(window.location.search);
      return urlParams.get(name);
    },

    // LocalStorage with expiry
    setStorage: function(key, value, days) {
      const item = {
        value: value,
        expiry: Date.now() + (days * 24 * 60 * 60 * 1000)
      };
      try {
        localStorage.setItem(CONFIG.STORAGE_PREFIX + key, JSON.stringify(item));
      } catch (e) {
        console.warn('Affiliate Tracker: localStorage unavailable');
      }
    },

    // Set cross-subdomain cookie
    setCookie: function(name, value, days) {
      const date = new Date();
      date.setTime(date.getTime() + (days * 24 * 60 * 60 * 1000));
      const expires = 'expires=' + date.toUTCString();
      // Set cookie for root domain so app.qunvert.com can read it
      const domain = this.getRootDomain();
      document.cookie = name + '=' + value + ';' + expires + ';path=/;domain=' + domain + ';SameSite=Lax';
    },

    // Get cookie value
    getCookie: function(name) {
      const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
      return match ? match[2] : null;
    },

    // Get root domain (e.g., .qunvert.com from www.qunvert.com)
    getRootDomain: function() {
      const hostname = window.location.hostname;
      const parts = hostname.split('.');
      if (parts.length <= 2) return '.' + hostname;
      return '.' + parts.slice(-2).join('.');
    },

    getStorage: function(key) {
      try {
        const itemStr = localStorage.getItem(CONFIG.STORAGE_PREFIX + key);
        if (!itemStr) return null;
        
        const item = JSON.parse(itemStr);
        if (Date.now() > item.expiry) {
          localStorage.removeItem(CONFIG.STORAGE_PREFIX + key);
          return null;
        }
        return item.value;
      } catch (e) {
        return null;
      }
    },

    // FNV-1a hash function
    hashFNV1a: function(str) {
      let hash = 2166136261;
      for (let i = 0; i < str.length; i++) {
        hash ^= str.charCodeAt(i);
        hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
      }
      return (hash >>> 0).toString(36);
    }
  };

  // Device Fingerprinting
  const fingerprint = {
    // Canvas fingerprint
    getCanvasFingerprint: function() {
      try {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const text = 'Panddo Affiliate Tracking 🔥';
        
        ctx.textBaseline = 'top';
        ctx.font = '14px Arial';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#f60';
        ctx.fillRect(125, 1, 62, 20);
        ctx.fillStyle = '#069';
        ctx.fillText(text, 2, 15);
        ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
        ctx.fillText(text, 4, 17);
        
        return canvas.toDataURL();
      } catch (e) {
        return 'canvas_blocked';
      }
    },

    // WebGL fingerprint
    getWebGLFingerprint: function() {
      try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
        if (!gl) return 'no_webgl';
        
        const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
        if (!debugInfo) return 'no_debug_info';
        
        return gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL);
      } catch (e) {
        return 'webgl_blocked';
      }
    },

    // Audio context fingerprint
    getAudioFingerprint: function() {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return 'no_audio';
        
        const context = new AudioContext();
        const oscillator = context.createOscillator();
        const analyser = context.createAnalyser();
        const gainNode = context.createGain();
        const scriptProcessor = context.createScriptProcessor(4096, 1, 1);
        
        gainNode.gain.value = 0;
        oscillator.connect(analyser);
        analyser.connect(scriptProcessor);
        scriptProcessor.connect(gainNode);
        gainNode.connect(context.destination);
        
        oscillator.start(0);
        const sum = analyser.frequencyBinCount;
        oscillator.stop();
        
        return sum.toString();
      } catch (e) {
        return 'audio_blocked';
      }
    },

    // Generate comprehensive device fingerprint
    generate: function() {
      const components = [
        navigator.userAgent || 'unknown',
        navigator.language || 'unknown',
        navigator.platform || 'unknown',
        screen.width + 'x' + screen.height,
        screen.colorDepth || 'unknown',
        new Date().getTimezoneOffset().toString(),
        !!window.sessionStorage,
        !!window.localStorage,
        this.getCanvasFingerprint(),
        this.getWebGLFingerprint(),
        this.getAudioFingerprint()
      ];
      
      const fingerprintString = components.join('|||');
      return utils.hashFNV1a(fingerprintString);
    }
  };

  // Pixel firing functions
  const pixelManager = {
    // Track if pixels are already loaded
    loadedPixels: {},

    // Load Facebook Pixel
    loadFacebookPixel: function(pixelId) {
      if (this.loadedPixels['facebook_' + pixelId]) return Promise.resolve();
      
      return new Promise(function(resolve) {
        if (!window.fbq) {
          (function(f,b,e,v,n,t,s) {
            if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)
          })(window, document,'script','https://connect.facebook.net/en_US/fbevents.js');
        }
        window.fbq('init', pixelId);
        pixelManager.loadedPixels['facebook_' + pixelId] = true;
        console.log('🔵 Facebook Pixel loaded:', pixelId);
        resolve();
      });
    },

    // Load TikTok Pixel
    loadTikTokPixel: function(pixelId) {
      if (this.loadedPixels['tiktok_' + pixelId]) return Promise.resolve();
      
      return new Promise(function(resolve) {
        if (!window.ttq) {
          (function(w, d, t) {
            w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=i,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript",o.async=!0,o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};
          })(window, document, 'ttq');
        }
        window.ttq.load(pixelId);
        pixelManager.loadedPixels['tiktok_' + pixelId] = true;
        console.log('🎵 TikTok Pixel loaded:', pixelId);
        resolve();
      });
    },

    // Load Google Analytics (gtag.js)
    loadGoogleAnalytics: function(measurementId) {
      if (this.loadedPixels['google_' + measurementId]) return Promise.resolve();
      
      return new Promise(function(resolve) {
        if (!window.gtag) {
          var script = document.createElement('script');
          script.async = true;
          script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
          document.head.appendChild(script);
          
          window.dataLayer = window.dataLayer || [];
          window.gtag = function() { dataLayer.push(arguments); };
          window.gtag('js', new Date());
        }
        window.gtag('config', measurementId);
        pixelManager.loadedPixels['google_' + measurementId] = true;
        console.log('📊 Google Analytics loaded:', measurementId);
        resolve();
      });
    },

    // Fire PageView event on all pixels
    firePageView: function(pixels) {
      if (!pixels) return;
      console.log('🔥 Firing PageView pixels:', pixels);

      if (pixels.facebook) {
        this.loadFacebookPixel(pixels.facebook).then(function() {
          window.fbq('track', 'PageView');
          console.log('🔵 Facebook PageView fired');
        });
      }

      if (pixels.tiktok) {
        this.loadTikTokPixel(pixels.tiktok).then(function() {
          window.ttq.page();
          console.log('🎵 TikTok PageView fired');
        });
      }

      if (pixels.google) {
        this.loadGoogleAnalytics(pixels.google).then(function() {
          window.gtag('event', 'page_view');
          console.log('📊 Google PageView fired');
        });
      }
    },

    // Fire CompleteRegistration event on all pixels
    fireCompleteRegistration: function(pixels, data) {
      if (!pixels) return;
      console.log('🔥 Firing CompleteRegistration pixels:', pixels);
      data = data || {};

      if (pixels.facebook) {
        this.loadFacebookPixel(pixels.facebook).then(function() {
          window.fbq('track', 'CompleteRegistration', {
            content_name: data.contentName || 'User Signup',
            status: 'complete'
          });
          console.log('🔵 Facebook CompleteRegistration fired');
        });
      }

      if (pixels.tiktok) {
        this.loadTikTokPixel(pixels.tiktok).then(function() {
          window.ttq.track('CompleteRegistration', {
            content_name: data.contentName || 'User Signup'
          });
          console.log('🎵 TikTok CompleteRegistration fired');
        });
      }

      if (pixels.google) {
        this.loadGoogleAnalytics(pixels.google).then(function() {
          window.gtag('event', 'sign_up', {
            method: data.method || 'email'
          });
          console.log('📊 Google sign_up fired');
        });
      }
    },

    // Fire Purchase event on all pixels
    firePurchase: function(pixels, data) {
      if (!pixels) return;
      console.log('🔥 Firing Purchase pixels:', pixels);
      data = data || {};

      if (pixels.facebook) {
        this.loadFacebookPixel(pixels.facebook).then(function() {
          window.fbq('track', 'Purchase', {
            value: data.revenue || 0,
            currency: data.currency || 'USD',
            content_name: data.planName || 'Subscription'
          });
          console.log('🔵 Facebook Purchase fired:', data.revenue);
        });
      }

      if (pixels.tiktok) {
        this.loadTikTokPixel(pixels.tiktok).then(function() {
          window.ttq.track('CompletePayment', {
            value: data.revenue || 0,
            currency: data.currency || 'USD',
            content_name: data.planName || 'Subscription'
          });
          console.log('🎵 TikTok CompletePayment fired:', data.revenue);
        });
      }

      if (pixels.google) {
        this.loadGoogleAnalytics(pixels.google).then(function() {
          window.gtag('event', 'purchase', {
            value: data.revenue || 0,
            currency: data.currency || 'USD',
            transaction_id: data.transactionId || 'sub_' + Date.now(),
            items: [{
              item_name: data.planName || 'Subscription',
              price: data.revenue || 0
            }]
          });
          console.log('📊 Google purchase fired:', data.revenue);
        });
      }
    }
  };

  // Tracking Functions
  const tracker = {
    // Extract affiliate ID from URL (priority order)
    getAffiliateId: function() {
      return utils.getURLParam('aff') ||
             utils.getURLParam('affiliate_id') ||
             utils.getURLParam('ref') ||
             utils.getURLParam('ref_id') ||
             utils.getStorage(CONFIG.AFFILIATE_ID_KEY);
    },

    // Get or generate click ID
    getClickId: function() {
      let clickId = utils.getStorage(CONFIG.CLICK_ID_KEY);
      
      // Generate new click ID if affiliate ID in URL (new campaign)
      const hasAffParam = utils.getURLParam('aff') || 
                         utils.getURLParam('affiliate_id') || 
                         utils.getURLParam('ref') || 
                         utils.getURLParam('ref_id');
      
      if (hasAffParam || !clickId) {
        clickId = utils.generateUUID();
        utils.setStorage(CONFIG.CLICK_ID_KEY, clickId, CONFIG.EXPIRY_DAYS);
        // Also set cross-subdomain cookie for app.qunvert.com
        utils.setCookie('qunvert_click_id', clickId, CONFIG.EXPIRY_DAYS);
      }
      
      return clickId;
    },

    // Get or generate device fingerprint
    getDeviceFingerprint: function() {
      let fp = utils.getStorage(CONFIG.FINGERPRINT_KEY);
      if (!fp) {
        fp = fingerprint.generate();
        utils.setStorage(CONFIG.FINGERPRINT_KEY, fp, 365); // 1 year
      }
      return fp;
    },

    // Send tracking event
    sendEvent: function(eventType, data) {
      const affiliateId = this.getAffiliateId();
      console.log('📤 Affiliate Tracker: sendEvent', eventType, 'affiliateId:', affiliateId);
      if (!affiliateId) {
        console.log('⚠️ Affiliate Tracker: No affiliate ID found, skipping track');
        return Promise.resolve();
      }

      // Store affiliate ID
      utils.setStorage(CONFIG.AFFILIATE_ID_KEY, affiliateId, CONFIG.EXPIRY_DAYS);

      const payload = {
        type: eventType,
        affiliateId: affiliateId,
        clickId: this.getClickId(),
        deviceFingerprint: this.getDeviceFingerprint(),
        
        // UTM Parameters
        utmSource: utils.getURLParam('utm_source'),
        utmMedium: utils.getURLParam('utm_medium'),
        utmCampaign: utils.getURLParam('utm_campaign'),
        utmTerm: utils.getURLParam('utm_term'),
        utmContent: utils.getURLParam('utm_content'),
        
        // Browser & Device Info
        userAgent: navigator.userAgent,
        screenResolution: screen.width + 'x' + screen.height,
        language: navigator.language,
        platform: navigator.platform,
        
        // URLs
        referrerUrl: document.referrer || null,
        landingUrl: window.location.href,
        
        // Timestamp
        timestamp: new Date().toISOString(),
        
        // Additional data
        ...data
      };

      // Send to API
      console.log('📤 Affiliate Tracker: Sending to', CONFIG.API_ENDPOINT, payload);
      return fetch(CONFIG.API_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        keepalive: true // Ensure request completes even if page unloads
      })
      .then(response => {
        console.log('📥 Affiliate Tracker: Response status', response.status);
        if (!response.ok) {
          console.warn('⚠️ Affiliate Tracker: API returned', response.status);
        }
        return response.json();
      })
      .then(data => {
        console.log('✅ Affiliate Tracker: Response', data);
        
        // Fire pixels based on event type
        if (data.pixels) {
          if (eventType === 'install') {
            pixelManager.fireCompleteRegistration(data.pixels, payload);
          } else if (eventType === 'active_plan') {
            pixelManager.firePurchase(data.pixels, {
              revenue: payload.revenue,
              planName: payload.planName,
              currency: 'USD'
            });
          }
        }
        
        return data;
      })
      .catch(error => {
        console.error('❌ Affiliate Tracker: Failed to send event', error);
      });
    },

    // Track initial visit (ALL visitors - organic + affiliated)
    trackVisit: function() {
      const affiliateId = this.getAffiliateId();
      console.log('🔍 Affiliate Tracker: Checking URL', window.location.search);
      console.log('🔍 Affiliate Tracker: affiliateId =', affiliateId || '(organic)');

      // Check if we already tracked this visit
      const lastVisit = utils.getStorage('last_visit');
      const now = Date.now();
      
      // Track visit if first time or more than 5 minutes ago
      const cooldownMs = 5 * 60 * 1000; // 5 minutes
      if (!lastVisit || (now - lastVisit > cooldownMs)) {
        console.log('📤 Panddo Tracker: Sending visit event...');
        this.sendVisitEvent(affiliateId);
        utils.setStorage('last_visit', now, 1);
      } else {
        const minutesLeft = Math.ceil((cooldownMs - (now - lastVisit)) / 60000);
        console.log(`⏳ Panddo Tracker: Visit already tracked, cooldown ${minutesLeft} min remaining`);
      }
    },

    // Send visit event (works for both organic and affiliated)
    sendVisitEvent: function(affiliateId) {
      const clickId = this.getClickId();
      
      const payload = {
        type: 'visit',
        affiliateId: affiliateId || null,  // null for organic
        clickId: clickId,
        deviceFingerprint: this.getDeviceFingerprint(),
        utmSource: utils.getURLParam('utm_source'),
        utmMedium: utils.getURLParam('utm_medium'),
        utmCampaign: utils.getURLParam('utm_campaign'),
        utmTerm: utils.getURLParam('utm_term'),
        utmContent: utils.getURLParam('utm_content'),
        userAgent: navigator.userAgent,
        screenResolution: screen.width + 'x' + screen.height,
        language: navigator.language,
        platform: navigator.platform,
        referrerUrl: document.referrer || null,
        landingUrl: window.location.href
      };

      console.log('📤 Affiliate Tracker: Sending visit', affiliateId ? 'AFFILIATED' : 'ORGANIC', payload);
      
      return fetch(CONFIG.API_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true
      })
      .then(response => {
        console.log('📥 Affiliate Tracker: Response status', response.status);
        return response.json();
      })
      .then(data => {
        console.log('✅ Affiliate Tracker: Visit tracked', data);
        
        // Fire PageView pixels if affiliate has them configured
        if (data.pixels) {
          pixelManager.firePageView(data.pixels);
        }
        
        return data;
      })
      .catch(error => {
        console.error('❌ Affiliate Tracker: Failed', error);
      });
    }
  };

  // Public API
  const AffiliateTracker = {
    // Track user installation/signup
    trackInstall: function(userEmail) {
      return tracker.sendEvent('install', {
        userEmail: userEmail || null
      });
    },

    // Track active plan subscription
    trackActivePlan: function(planName, revenue, userEmail) {
      return tracker.sendEvent('active_plan', {
        planName: planName || 'Unknown',
        revenue: revenue || 0,
        userEmail: userEmail || null
      });
    },

    // Get current affiliate ID
    getAffiliateId: function() {
      return tracker.getAffiliateId();
    },

    // Get current click ID
    getClickId: function() {
      return tracker.getClickId();
    },

    // Manual visit tracking
    trackVisit: function() {
      return tracker.trackVisit();
    }
  };

  // Auto-track visit on page load
  console.log('🚀 Panddo Tracker: Initializing...');
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function() {
      console.log('🚀 Panddo Tracker: DOM loaded, tracking visit');
      tracker.trackVisit();
    });
  } else {
    console.log('🚀 Panddo Tracker: DOM ready, tracking visit');
    tracker.trackVisit();
  }

  // Export to window
  window.AffiliateTracker = AffiliateTracker;

})(window);

