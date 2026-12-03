const passport = require('passport');
const { Strategy: GoogleStrategy } = require('passport-google-oauth20');
const { Strategy: FacebookStrategy } = require('passport-facebook');
const { findOrCreateSocialUser } = require('../services/socialAuthService');

const backendUrl = process.env.BACKEND_URL || 'http://localhost:3000';

const verifyProfile = (provider) => (accessToken, refreshToken, profile, done) => {
  const email = profile.emails?.[0]?.value;
  const name =
    profile.displayName ||
    [profile.name?.givenName, profile.name?.familyName].filter(Boolean).join(' ');

  findOrCreateSocialUser({
    provider,
    providerId: profile.id,
    email,
    name,
  }).then(
    (user) => done(null, user),
    (error) => done(error)
  );
};

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    'google',
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL:
          process.env.GOOGLE_CALLBACK_URL ||
          `${backendUrl}/api/v1/auth/google/callback`,
        scope: ['profile', 'email'],
      },
      verifyProfile('google')
    )
  );
}

if (process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET) {
  passport.use(
    'facebook',
    new FacebookStrategy(
      {
        clientID: process.env.FACEBOOK_APP_ID,
        clientSecret: process.env.FACEBOOK_APP_SECRET,
        callbackURL:
          process.env.FACEBOOK_CALLBACK_URL ||
          `${backendUrl}/api/v1/auth/facebook/callback`,
        profileFields: ['id', 'displayName', 'emails'],
        enableProof: true,
      },
      verifyProfile('facebook')
    )
  );
}

module.exports = passport;
