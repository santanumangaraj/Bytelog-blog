"use strict";

export default (sequelize, DataTypes) => {
  const report = sequelize.define(
    "report",
    {
      targetType: {
        type: DataTypes.ENUM("blog", "user"),
        allowNull: false,
      },
      targetId: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      reportedBy: {
        type: DataTypes.INTEGER,
        allowNull: false,
      },
      reason: {
        type: DataTypes.ENUM("spam", "harassment", "inappropriate", "misinformation", "copyright", "other"),
        allowNull: false,
      },
      details: {
        type: DataTypes.STRING(1000),
      },
      status: {
        type: DataTypes.ENUM("pending", "resolved", "dismissed"),
        allowNull: false,
        defaultValue: "pending",
      },
      reviewedBy: {
        type: DataTypes.INTEGER,
      },
      reviewedAt: {
        type: DataTypes.DATE,
      },
    },
    {
      modelName: "report",
      tableName: "reports",
    }
  );

  report.associate = (models) => {
    report.belongsTo(models.user, { foreignKey: "reportedBy", as: "reporter" });
  };

  return report;
};
