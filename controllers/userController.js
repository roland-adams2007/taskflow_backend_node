const asyncHandler = require('express-async-handler');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { responseHandler } = require('../middleware/responseHandler');
const generateUUID = require('../utils/generateUUID');
const User = require('../models/User');
const { randomUUID } = require('crypto');




const loginUser = asyncHandler(async function (req, res) {
    const { email, password } = req.body;
    if (!email) {
        res.status(400);
        throw new Error('Email is required');
    }

    if (!password) {
        res.status(400);
        throw new Error('Password is required');
    }

    const user = await User.findByEmail(email);
    if (!user) {
        res.status(400);
        throw new Error('Invaild credentials');
    }

    if (password && (await bcrypt.compare(password, user.password))) {
        const nowUtc = new Date().toISOString().slice(0, 19).replace('T', ' ');
        const jti = randomUUID();
        const expires_at = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
        const insertTokenResult = await User.insertToken({ jti, uuid: user.uuid, expires_at, created_at: nowUtc });
        if (insertTokenResult) {
            const accessToken = jwt.sign(
                {
                    user: {
                        uuid: user.uuid,
                        fname: user.fname,
                        lname: user.lname,
                        email: user.email,
                    },
                    jti: jti,
                },
                process.env.SECURE_LS_SECRET,
                { expiresIn: '1d' }
            );
            res.status(200);
            responseHandler(res, { accessToken }, 'Login successfully')
        } else {
            res.status(400);
            throw new Error('Unable to login')
        }
    } else {
        res.status(400);
        throw new Error('Invaild credentials');
    }



})

const regUser = asyncHandler(async function (req, res) {
    const { fname, lname, email, password } = req.body;

    if (!fname) {
        res.status(400);
        throw new Error('Firstname is required');
    }

    if (!lname) {
        res.status(400);
        throw new Error('Lastname is required');
    }

    if (!email) {
        res.status(400);
        throw new Error('Email is required');
    }

    const existingEmail = await User.findByEmail(email);

    if (existingEmail) {
        res.status(400);
        throw new Error('Email already existing');
    }

    if (!password) {
        res.status(400);
        throw new Error('Password is required');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const nowUtc = new Date().toISOString().slice(0, 19).replace('T', ' ');
    const uuid = generateUUID();

    const insertResult = await User.create({ fname, lname, uuid, email, password: hashedPassword, createdAt: nowUtc });
    const jti = randomUUID();
    const expires_at = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
    if (insertResult) {
        const insertTokenResult = await User.insertToken({ jti, uuid, expires_at, created_at: nowUtc });
        if (insertTokenResult) {
            const accessToken = jwt.sign({
                user: {
                    uuid: uuid,
                    fname: fname,
                    lname: lname,
                    email: email,
                },
                jti: jti,
            }, process.env.SECURE_LS_SECRET, { expiresIn: "1d" });

            res.status(200);
            responseHandler(res, { accessToken }, 'Register successfully')

        } else {
            res.status(400);
            throw new Error('Unable to register')
        }

    } else {
        res.status(400);
        throw new Error('Unabie to register');
    }
})

const currentUser = asyncHandler(async function (req, res) {
    res.status(200);
    responseHandler(res, req.user, 'Current user');
})

const logoutUser = asyncHandler(async function (req, res) {
    const jti = req.jti;
    const result = User.logout(jti);

    if (!result) {
        res.status(400);
        throw new Error('Invalid token.');
    }

    if (result.affectedRows == 0) {
        res.status(400);
        throw new Error('Token not found or already revoked.');
    }

    res.status(200);
    responseHandler(res, null, 'Logout successful. Token revoked.')
})

module.exports = { loginUser, regUser, currentUser, logoutUser }