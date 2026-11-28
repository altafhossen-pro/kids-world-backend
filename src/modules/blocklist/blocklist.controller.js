const Blocklist = require('./blocklist.model');
const sendResponse = require('../../utils/sendResponse');
const { normalizeIp, normalizeIpv4Cidr } = require('../../utils/ipUtils');

// Block an IP, IP/CIDR, Phone, Visitor ID, or Fingerprint
exports.blockEntity = async (req, res) => {
  try {
    const { type, reason, responseMsg, days } = req.body;
    let value = req.body.value !== undefined ? String(req.body.value).trim() : '';

    if (!type || !['ip', 'phone', 'visitorId', 'fingerprint'].includes(type)) {
      return sendResponse({
        res,
        statusCode: 400,
        success: false,
        message: 'Valid block type (ip, phone, visitorId, or fingerprint) is required'
      });
    }

    if (!value) {
      return sendResponse({
        res,
        statusCode: 400,
        success: false,
        message: 'Block value is required'
      });
    }

    if (type === 'ip') {
      if (value.includes('/')) {
        const normalizedCidr = normalizeIpv4Cidr(value);
        if (!normalizedCidr) {
          return sendResponse({
            res,
            statusCode: 400,
            success: false,
            message: 'Invalid IPv4 CIDR range format (example: 103.145.74.0/24)'
          });
        }
        value = normalizedCidr;
      } else {
        value = normalizeIp(value);
      }
    }

    let expiresAt = null;
    if (days && !isNaN(days) && days > 0) {
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + Number(days));
    }

    // Check if already exists
    const existingBlock = await Blocklist.findOne({ value });
    
    if (existingBlock) {
      // Update existing
      existingBlock.type = type;
      if (reason !== undefined) existingBlock.reason = reason;
      if (responseMsg !== undefined) existingBlock.responseMsg = responseMsg;
      existingBlock.expiresAt = expiresAt;
      existingBlock.blockedBy = req.user._id;
      await existingBlock.save();
      
      return sendResponse({
        res,
        statusCode: 200,
        success: true,
        message: `${type.toUpperCase()} block updated successfully`,
        data: existingBlock
      });
    }

    // Create new block
    const newBlock = new Blocklist({
      type,
      value,
      reason,
      responseMsg,
      expiresAt,
      blockedBy: req.user._id
    });

    await newBlock.save();

    return sendResponse({
      res,
      statusCode: 201,
      success: true,
      message: `${type.toUpperCase()} blocked successfully`,
      data: newBlock
    });

  } catch (error) {
    return sendResponse({
      res,
      statusCode: 500,
      success: false,
      message: error.message || 'Server error while blocking'
    });
  }
};

// Unblock an IP or Phone
exports.unblockEntity = async (req, res) => {
  try {
    const { value } = req.params;

    if (!value) {
      return sendResponse({
        res,
        statusCode: 400,
        success: false,
        message: 'Value is required to unblock'
      });
    }

    const deletedBlock = await Blocklist.findOneAndDelete({ value });

    if (!deletedBlock) {
      return sendResponse({
        res,
        statusCode: 404,
        success: false,
        message: 'Block record not found'
      });
    }

    return sendResponse({
      res,
      statusCode: 200,
      success: true,
      message: 'Unblocked successfully',
      data: deletedBlock
    });

  } catch (error) {
    return sendResponse({
      res,
      statusCode: 500,
      success: false,
      message: error.message || 'Server error while unblocking'
    });
  }
};

// Get all blocks
exports.getAllBlocks = async (req, res) => {
  try {
    const { type } = req.query;
    
    // Clean up expired blocks automatically when fetched
    await Blocklist.deleteMany({ expiresAt: { $lt: new Date() } });

    const query = {};
    if (type && ['ip', 'phone', 'visitorId', 'fingerprint'].includes(type)) {
      query.type = type;
    }

    const blocks = await Blocklist.find(query).sort({ createdAt: -1 }).populate('blockedBy', 'name email');

    return sendResponse({
      res,
      statusCode: 200,
      success: true,
      message: 'Blocklist fetched successfully',
      data: blocks
    });

  } catch (error) {
    return sendResponse({
      res,
      statusCode: 500,
      success: false,
      message: error.message || 'Server error while fetching blocklist'
    });
  }
};
