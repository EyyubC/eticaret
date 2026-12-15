process.env.MEDUSA_DISABLE_TELEMETRY = "true"
const { MetadataStorage } = require("@medusajs/framework/mikro-orm/core")

MetadataStorage.clear()