"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.findActiveStaffUser = findActiveStaffUser;
const staff_status_1 = require("../../shared/staff-status");
/** An active staff user by id, with the roles permission checks read, or null. */
async function findActiveStaffUser(id) {
    const models = require('../models');
    const user = await models.User.findOne({ id, status: 'all' }, { withRelated: ['roles'] });
    return user && (0, staff_status_1.isActiveStaffStatus)(user.get('status')) ? user : null;
}
