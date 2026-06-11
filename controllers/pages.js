const express = require("express");
const router = express.Router();
const asyncWrap = require("../utils/asyncWrap");
const User = require("../models/user");
const Song = require("../models/song");
// NOTE: controllersPages intentionally not required here to avoid recursion
function escapeRegex(text) {
  return text.replace(/[-[\]{}()*+?.,\\^$|]/g, "\\$&");
}

module.exports.renderLandingPage = async (req, res) => {
  res.redirect("/song");
};

module.exports.renderTermsPage = async (req, res) => {
  res.render("pages/terms&conditions", {
    title: "Terms & Conditions – NaeVerse",
    metaDescription: "Read our terms and conditions for using NaeVerse.",
  });
};

module.exports.renderPrivacyPage = async (req, res) => {
  res.render("pages/privacyPolicy", {
    title: "Privacy Policy – NaeVerse",
    metaDescription: "Learn how we protect your privacy at NaeVerse.",
  });
};

module.exports.renderAboutPage = async (req, res) => {
  res.render("pages/about", {
    title: "About – UOS Past Papers",
    metaDescription: "Learn about the UOS Past Papers project and our mission.",
  });
};

module.exports.renderSearchResults = async (req, res) => {
  try {
    const searchQuery = (req.query.search || "").toString().trim();
    if (!searchQuery) {
      return res.render("searchedResults", {
        songs: [],
        searchQuery: "",
        title: "Search results – Naetify",
        metaDescription: "Search results on Naetify",
      });
    }

    const normalizedQuery = searchQuery
      .toLowerCase()
      .replace(/\s+/g, " ")
      .trim();
    const escaped = escapeRegex(searchQuery);
    const directRegex = new RegExp(escaped, "i");
    const tokenRegex = new RegExp(
      searchQuery.split(/\s+/).map(escapeRegex).join("|"),
      "i",
    );

    // Get initial candidate set using regex to avoid scanning whole collection.
    let candidates = await Song.find({
      $or: [
        { title: { $regex: directRegex } },
        { title: { $regex: tokenRegex } },
      ],
    })
      .limit(500)
      .lean();

    // If no candidates, widen search to a larger sample
    if (!candidates || candidates.length === 0) {
      candidates = await Song.find({}).limit(1000).lean();
    }

    // Levenshtein distance for fuzzy similarity
    function levenshtein(a, b) {
      if (a === b) return 0;
      const al = a.length;
      const bl = b.length;
      if (al === 0) return bl;
      if (bl === 0) return al;
      const matrix = Array.from({ length: al + 1 }, () => new Array(bl + 1));
      for (let i = 0; i <= al; i++) matrix[i][0] = i;
      for (let j = 0; j <= bl; j++) matrix[0][j] = j;
      for (let i = 1; i <= al; i++) {
        for (let j = 1; j <= bl; j++) {
          const cost = a[i - 1] === b[j - 1] ? 0 : 1;
          matrix[i][j] = Math.min(
            matrix[i - 1][j] + 1,
            matrix[i][j - 1] + 1,
            matrix[i - 1][j - 1] + cost,
          );
        }
      }
      return matrix[al][bl];
    }

    const qTokens = normalizedQuery.split(/\s+/).filter(Boolean);

    const scored = (candidates || []).map((song) => {
      const title = (song.title || "").toLowerCase();
      const titleTokens = title.split(/\s+/).filter(Boolean);

      // token-level matching: prefer word-level matches over short-letter matches
      let matchedTokens = 0;
      for (const q of qTokens) {
        if (!q) continue;
        const qlen = q.length;
        let tokenMatched = false;

        // For very short queries (1-2 chars) require whole-word match to avoid noisy hits
        if (qlen <= 2) {
          const wordRegex = new RegExp("\\b" + escapeRegex(q) + "\\b", "i");
          tokenMatched = wordRegex.test(title);
        } else {
          // allow substring match for tokens of length >= 3
          if (title.indexOf(q) !== -1) {
            tokenMatched = true;
          } else {
            // fallback to fuzzy token-to-token comparison
            let bestSim = 0;
            for (const tt of titleTokens) {
              const lev = levenshtein(q, tt);
              const maxL = Math.max(q.length, tt.length, 1);
              const sim = 1 - lev / maxL;
              if (sim > bestSim) bestSim = sim;
            }
            const simThreshold = qlen <= 4 ? 0.75 : 0.6;
            tokenMatched = bestSim >= simThreshold;
          }
        }

        if (tokenMatched) matchedTokens++;
      }

      const tokenMatchRatio = qTokens.length
        ? matchedTokens / qTokens.length
        : 0;

      // full-string similarity (fallback)
      const lev = levenshtein(normalizedQuery, title);
      const maxLen = Math.max(normalizedQuery.length, title.length, 1);
      const fullSim = 1 - lev / maxLen; // similarity between 0..1

      // final score: prefer token match ratio but allow full-string fuzzy as fallback
      const finalScore = Math.max(
        tokenMatchRatio,
        fullSim * 0.7 + tokenMatchRatio * 0.3,
      );
      return { song, score: finalScore, tokenMatchRatio, fullSim };
    });

    // Selection rules:
    // - multi-word queries: require at least half the words match (token ratio >= 0.5)
    //   or a reasonably high fuzzy score
    // - single-word queries: require the token to match (word/substring/fuzzy) or
    //   a higher fuzzy similarity to avoid short-letter matches
    const filtered = scored
      .filter((s) => {
        if (qTokens.length >= 2) {
          return s.tokenMatchRatio >= 0.5 || s.score >= 0.5;
        }
        // single token
        return s.tokenMatchRatio >= 1 || s.score >= 0.6;
      })
      .sort((a, b) => b.score - a.score)
      .map((s) => s.song);

    return res.render("searchedResults", {
      songs: filtered,
      searchQuery,
      title: `Search results for ${searchQuery} – Naetify`,
      metaDescription: `Search results for ${searchQuery} on Naetify.`,
    });
  } catch (err) {
    console.error("Search error:", err);
    return res.render("searchedResults", {
      songs: [],
      searchQuery: req.query.search || "",
    });
  }
};
