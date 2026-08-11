export const restrictTo = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'User context not found. Authentication required.' });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Forbidden: Role '${req.user.role}' is not authorized to access this resource.`,
      });
    }

    next();
  };
};

// Check if user is either the owner, referrer, or managing team leader of the bank, or is head admin
export const checkBankAccess = (getBankIdFunc) => {
  return async (req, res, next) => {
    try {
      const bankId = getBankIdFunc(req);
      if (!bankId) {
        return res.status(400).json({ message: 'Bank ID is required for access verification.' });
      }

      // If team leader head, grant full access
      if (req.user.role === 'team_leader_head') {
        return next();
      }

      // Load Bank
      const Bank = (await import('../models/Bank.js')).default;
      const bank = await Bank.findById(bankId);
      if (!bank) {
        return res.status(404).json({ message: 'Bank not found.' });
      }

      const userIdStr = req.user._id.toString();

      // If team leader, check if they manage this bank
      if (req.user.role === 'team_leader') {
        if (bank.managedByTeamLeader.toString() === userIdStr) {
          req.bank = bank; // Cache bank object in request
          return next();
        }
        return res.status(403).json({ message: 'Forbidden: You do not manage this bank.' });
      }

      // If donor, check if they referred the bank or own the bank
      if (req.user.role === 'donor') {
        const isReferrer = bank.referredBy && bank.referredBy.toString() === userIdStr;
        
        // Match by email or phone for ownership
        const isOwner = 
          bank.ownerEmail.toLowerCase() === req.user.email.toLowerCase() || 
          bank.ownerPhone === req.user.phone;

        if (isReferrer || isOwner) {
          req.bank = bank; // Cache bank object in request
          return next();
        }
        return res.status(403).json({ message: 'Forbidden: You do not have access to this bank.' });
      }

      return res.status(403).json({ message: 'Forbidden: Unauthorized role.' });
    } catch (error) {
      return res.status(500).json({ message: 'Error checking bank access permissions.', error: error.message });
    }
  };
};
