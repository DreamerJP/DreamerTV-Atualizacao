// The TV page reads every YouTube answer through JSON.parse (rule taken from TizenTube's adblock.js).
(function () {
  'use strict';
  if (window.__dreamerTubeBloqueio) return;
  window.__dreamerTubeBloqueio = true;

  var MAX_DEPTH = 40;
  var originalParse = JSON.parse;

  function isAd(item) {
    if (!item || typeof item !== 'object') return false;
    if (item.adSlotRenderer) return true;
    var reel = item.command && item.command.reelWatchEndpoint;
    return !!(reel && reel.adClientParams && reel.adClientParams.isAd);
  }

  function clean(node, depth) {
    if (!node || typeof node !== 'object' || depth > MAX_DEPTH) return node;
    if (Array.isArray(node)) {
      var kept = [];
      for (var i = 0; i < node.length; i++) {
        if (!isAd(node[i])) kept.push(clean(node[i], depth + 1));
      }
      return kept;
    }
    if (node.adPlacements) node.adPlacements = [];
    if (node.adSlots) node.adSlots = [];
    if (node.playerAds) node.playerAds = false;
    for (var key in node) {
      if (Object.prototype.hasOwnProperty.call(node, key) && node[key] && typeof node[key] === 'object') {
        node[key] = clean(node[key], depth + 1);
      }
    }
    return node;
  }

  JSON.parse = function () {
    var result = originalParse.apply(this, arguments);
    try {
      return clean(result, 0);
    } catch (e) {
      return result;
    }
  };
})();
