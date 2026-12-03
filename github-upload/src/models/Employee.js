const mongoose = require('mongoose');

const employeeSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: [true, 'firstName is required'], trim: true },
    lastName: { type: String, required: [true, 'lastName is required'], trim: true },
    email: {
      type: String,
      required: [true, 'email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'email is not valid'],
    },
    phone: { type: String, trim: true },
    department: { type: String, required: [true, 'department is required'], trim: true },
    position: { type: String, required: [true, 'position is required'], trim: true },
    salary: { type: Number, required: [true, 'salary is required'], min: [0, 'salary cannot be negative'] },
    dateOfJoining: { type: Date, default: Date.now },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        delete ret._id;
        return ret;
      },
    },
  }
);

employeeSchema.index({ department: 1 });

module.exports = mongoose.model('Employee', employeeSchema);
