import user from "../models/user.js";
import db from "../models/index.js";
import { Op } from "sequelize"
const User = db.user;

const createUser = async(data)=>{
    return await User.create(data)
}

const findByEmailOrUsername = async(data)=>{

    const {username,email} = data

    return await User.findOne({
        where: {
            [Op.or]: [{ username }, { email }]
        }
    });
}

// Another account already using this username or email?
const findOtherUserWith = async(userId, field, value)=>{
    return await User.findOne({ where: { [field]: value, id: { [Op.ne]: userId } } })
}

const findByIdentifier = async(identifier)=>{

    return await User.findOne({
        where:{
            [Op.or]:[{email:identifier},{username:identifier}]
        }
    });
}

const findUserByPk = async(userId)=>{

    return await User.findByPk(userId, {
        attributes: ["id","username", "fullName", "email","avatarImageUrl","role","status","emailVerified","trustedAuthor","createdAt"]
    })
}
const findByPkWithAllFields = async(userId)=>{

    return await User.findByPk(userId)
}

const findByResetToken = async(hashedToken)=>{

    return await User.findOne({
        where:{ passwordResetToken: hashedToken }
    })
}

const findByVerifyToken = async(hashedToken)=>{

    return await User.findOne({
        where:{ emailVerifyToken: hashedToken }
    })
}

const updateUser = async(user,data)=>{
    return await user.update(data)
}

export {
    findOtherUserWith,
    createUser,
    findByIdentifier,
    findByPkWithAllFields,
    findByEmailOrUsername,
    findByResetToken,
    findByVerifyToken,
    findUserByPk,
    updateUser
}