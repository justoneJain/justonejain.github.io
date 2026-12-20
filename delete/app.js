// Account deletion for people who no longer have the app (Google Play requirement).
// Uses only the public URL and publishable key; row-level security and the
// delete_account() RPC (signed-in callers only, deletes the caller) do the rest.
(function () {
  'use strict';

  var SUPABASE_URL = 'https://mjfnqqzkzdlpuhbahkql.supabase.co';
  var SUPABASE_KEY = 'sb_publishable_Ix1pK-ORFSGgRjxGdSnbOQ_XrAXoZwP';
  var PAGE_URL = window.location.origin + window.location.pathname;

  var $ = function (id) {
    return document.getElementById(id);
  };
  var statusEl = $('status');

  function say(text) {
    statusEl.textContent = text || '';
  }

  function show(view) {
    ['signin', 'confirm', 'deleted'].forEach(function (id) {
      $(id).hidden = id !== view;
    });
  }

  function busy(button, isBusy) {
    button.disabled = isBusy;
  }

  if (!window.supabase || !window.supabase.createClient) {
    say("This page couldn't load. Check your connection and refresh.");
    return;
  }

  var client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true },
  });

  function describe(user) {
    if (user.email) return user.email;
    if (user.phone) {
      var digits = String(user.phone).replace(/\D/g, '').slice(-10);
      return '+91 ' + digits.slice(0, 2) + '••••••' + digits.slice(-2);
    }
    return 'your account';
  }

  function render(session) {
    if (session && session.user) {
      $('who').textContent = describe(session.user);
      $('sure').hidden = true;
      $('delete').hidden = false;
      show('confirm');
    } else {
      show('signin');
    }
  }

  // Google returns here with ?code=…; supabase-js exchanges it on load.
  client.auth.getSession().then(function (result) {
    if (window.location.search || window.location.hash) {
      var params = new URLSearchParams(window.location.search);
      var err = params.get('error_description');
      if (err) say(err);
      history.replaceState(null, '', PAGE_URL);
    }
    render(result.data.session);
  });

  client.auth.onAuthStateChange(function (_event, session) {
    if (!$('deleted').hidden) return;
    render(session);
  });

  $('google').addEventListener('click', function () {
    say('');
    client.auth
      .signInWithOAuth({ provider: 'google', options: { redirectTo: PAGE_URL } })
      .then(function (r) {
        if (r.error) say(r.error.message);
      });
  });

  function mobile() {
    var digits = $('mobile').value.replace(/\D/g, '');
    return /^[6-9]\d{9}$/.test(digits) ? '+91' + digits : null;
  }

  $('send').addEventListener('click', function () {
    var phone = mobile();
    if (!phone) return say('Enter a 10-digit Indian mobile number.');
    say('');
    busy($('send'), true);
    client.auth.signInWithOtp({ phone: phone }).then(function (r) {
      busy($('send'), false);
      if (r.error) return say(r.error.message);
      $('otpbox').hidden = false;
      $('send').textContent = 'Send again';
      $('otp').focus();
    });
  });

  $('verify').addEventListener('click', function () {
    var phone = mobile();
    var token = $('otp').value.replace(/\D/g, '');
    if (!phone || token.length !== 6) return say('Enter the 6-digit code.');
    say('');
    busy($('verify'), true);
    client.auth.verifyOtp({ phone: phone, token: token, type: 'sms' }).then(function (r) {
      busy($('verify'), false);
      if (r.error) return say(r.error.message);
      render(r.data.session);
    });
  });

  $('delete').addEventListener('click', function () {
    $('delete').hidden = true;
    $('sure').hidden = false;
  });

  $('cancel').addEventListener('click', function () {
    $('sure').hidden = true;
    $('delete').hidden = false;
  });

  $('yes').addEventListener('click', function () {
    say('');
    busy($('yes'), true);
    client.rpc('delete_account').then(function (r) {
      busy($('yes'), false);
      if (r.error) return say("Couldn't delete. Try again, or email us.");
      // The user no longer exists on the server, so only clear this browser.
      client.auth.signOut({ scope: 'local' }).finally(function () {
        show('deleted');
      });
    });
  });

  $('signout').addEventListener('click', function () {
    client.auth.signOut({ scope: 'local' }).then(function () {
      say('');
      show('signin');
    });
  });
})();
