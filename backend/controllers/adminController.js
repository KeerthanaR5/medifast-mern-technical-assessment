const mongoose = require('mongoose');
const Pharmacy = require('../models/Pharmacy');
const User = require('../models/User');
const { queryPharmacies, getElementById } = require('../services/overpassService');
const { sendApproved, sendRejected } = require('../services/notificationService');
const { normalizeName, jaroWinkler, haversineMeters, proximityScore } = require('../utils/matching');

async function notifyApproved(ph) {
  if (!ph?.owner) return;
  const user = await User.findById(ph.owner).lean();
  await sendApproved(user, ph);
}
async function notifyRejected(ph) {
  if (!ph?.owner) return;
  const user = await User.findById(ph.owner).lean();
  await sendRejected(user, ph, ph.reviewNote);
}

const SCORE_THRESHOLD = 0.7;

// GET /api/admin/pharmacies/pending
// List unverified or low-scored auto matches
async function listPending(req, res) {
  try {
    const items = await Pharmacy.find({
      $or: [
        { verified: 'unverified' },
        { verified: 'auto' }
      ]
    }).select({
      name: 1,
      addressNormalized: 1,
      verified: 1,
      autoMatchScore: 1,
      externalId: 1,
      owner: 1,
      location: 1,
      createdAt: 1,
    }).lean();

    res.json({ success: true, count: items.length, data: items });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Failed to list pending pharmacies' });
  }
}

async function computeBestCandidate(ph) {
  if (!ph?.location?.coordinates || ph.location.coordinates.length !== 2) return null;
  const [lon, lat] = ph.location.coordinates;
  const candidates = await queryPharmacies(lat, lon, 100);
  const nameN = normalizeName(ph.name);
  let best = null;
  for (const c of candidates) {
    const cName = normalizeName(c.pharmacy_name || '');
    const nameSim = jaroWinkler(nameN, cName);
    let dist = null;
    if (c.coordinates?.lat != null && c.coordinates?.lon != null) {
      dist = haversineMeters({ lat, lon }, { lat: c.coordinates.lat, lon: c.coordinates.lon });
    }
    const score = 0.6 * proximityScore(dist) + 0.4 * nameSim;
    if (!best || score > best.score) best = { candidate: c, score, distance: dist };
  }
  return best;
}

// GET /api/admin/pharmacies/:id
async function getPharmacyDetail(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid pharmacy id' });
    }
    const ph = await Pharmacy.findById(req.params.id).lean();
    if (!ph) return res.status(404).json({ success:false, message:'Not found' });

    let candidate = null;
let candidateLookupUnavailable = false;

try {
  if (ph.externalId) {
    candidate = await getElementById(ph.externalId);
  } else {
    const best = await computeBestCandidate(ph);

    candidate = best
      ? {
          ...best.candidate,
          score: best.score,
          distance_m:
            best.distance != null
              ? Math.round(best.distance)
              : null
        }
      : null;
  }
} catch (error) {
  console.warn(
    'External pharmacy lookup unavailable:',
    error.message
  );

  candidate = null;
  candidateLookupUnavailable = true;
}

    res.json({ success:true, data: { pharmacy: ph, candidate, candidateLookupUnavailable } });
  } catch (e) {
    res.status(500).json({ success:false, message:'Failed to get pharmacy detail' });
  }
}

// PUT /api/admin/pharmacies/:id/approve
async function approvePharmacy(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid pharmacy id' });
    }
    const ph = await Pharmacy.findById(req.params.id);
    if (!ph) return res.status(404).json({ success:false, message:'Not found' });

    const {
      externalId,
      verificationConfirmed,
      verificationNote
    } = req.body || {};

    if (verificationConfirmed !== true) {
      return res.status(400).json({
        success: false,
        message: 'Independent pharmacy verification confirmation is required.'
      });
    }

    if (
      typeof verificationNote !== 'string' ||
      verificationNote.trim().length < 20
    ) {
      return res.status(400).json({
        success: false,
        message: 'Provide a verification note of at least 20 characters describing the license and ownership checks.'
      });
    }

    ph.verified = 'manual';

    if (externalId) ph.externalId = String(externalId);

    // Audit entry
    ph.auditTrail = ph.auditTrail || [];
    ph.auditTrail.push({
      action: 'approve',
      admin: req.user?.id || null,
      note: [
        `Manual verification confirmed: ${verificationNote.trim()}`,
        externalId ? `externalId=${externalId}` : null
      ].filter(Boolean).join('; ')
    });

    try {
      await mongoose.connection.transaction(async (session) => {
        await ph.save({ session });

        if (ph.owner) {
          const result = await User.updateOne(
            {
              _id: ph.owner,
              role: 'pharmacy'
            },
            {
              $set: {
                'pharmacyDetails.verified': true
              }
            },
            { session }
          );

          if (result.matchedCount !== 1) {
            throw new Error('Linked pharmacy owner not found');
          }
        }
      });
    } catch (e) {
      if (e?.code === 11000 && e?.keyPattern?.externalId) {
        return res.status(409).json({
          success: false,
          message: 'ExternalId already linked to another pharmacy'
        });
      }

      throw e;
    }
        // Send notification without affecting the saved approval
    try {
      await notifyApproved(ph);
    } catch (notificationError) {
      console.error(
        'Pharmacy approved, but owner notification failed:',
        notificationError
      );
    }

    res.json({
      success: true,
      data: {
        pharmacyId: ph._id,
        verified: ph.verified
      }
    });
    } catch (e) {
    console.error('Failed to approve pharmacy:', e);
    res.status(500).json({
      success: false,
      message: 'Failed to approve pharmacy'
    });
  }
}

// PUT /api/admin/pharmacies/:id/reject

async function rejectPharmacy(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid pharmacy id' });
    }
    const ph = await Pharmacy.findById(req.params.id);
    if (!ph) return res.status(404).json({ success:false, message:'Not found' });
    const { reviewNote } = req.body || {};
    ph.verified = 'rejected';
    ph.reviewNote = reviewNote || ph.reviewNote;
    // Audit entry
    ph.auditTrail = ph.auditTrail || [];
    ph.auditTrail.push({ action: 'reject', admin: req.user?.id || null, note: reviewNote });
    // Atomically reject the pharmacy and revoke owner verification
    await mongoose.connection.transaction(async (session) => {
      await ph.save({ session });

      if (ph.owner) {
        const result = await User.updateOne(
          {
            _id: ph.owner,
            role: 'pharmacy'
          },
          {
            $set: {
              'pharmacyDetails.verified': false
            }
          },
          { session }
        );

        if (result.matchedCount !== 1) {
          throw new Error('Linked pharmacy owner not found');
        }
      }
    });
    // Notification failure must not change the saved rejection result
    try {
      await notifyRejected(ph);
    } catch (notificationError) {
      console.error(
        'Pharmacy rejected, but owner notification failed:',
        notificationError
      );
    }

    res.json({
      success: true,
      data: {
        pharmacyId: ph._id,
        verified: ph.verified
      }
    });
  } catch (e) {
    res.status(500).json({ success:false, message:'Failed to reject pharmacy' });
  }
}

module.exports = { listPending, getPharmacyDetail, approvePharmacy, rejectPharmacy };
// GET /api/admin/pharmacies/:id/audit
async function getAudit(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid pharmacy id' });
    }
    const ph = await Pharmacy.findById(req.params.id).select({ auditTrail: 1, name: 1 }).lean();
    if (!ph) return res.status(404).json({ success:false, message:'Not found' });
    res.json({ success:true, data: ph.auditTrail || [] });
  } catch (e) {
    res.status(500).json({ success:false, message:'Failed to get audit trail' });
  }
}

module.exports.getAudit = getAudit;
