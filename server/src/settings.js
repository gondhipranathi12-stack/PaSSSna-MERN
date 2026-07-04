import { SystemSettings } from "./models.js";
import { restaurantConfig, setRestaurantConfig } from "./config.js";

export async function loadSystemSettings() {
  let settings = await SystemSettings.findOne();
  if (!settings) {
    settings = new SystemSettings(restaurantConfig);
    await settings.save();
  }
  
  const obj = settings.toObject();
  if (obj.restaurant) {
    Object.assign(obj, obj.restaurant);
  }
  const loadedConfig = { ...restaurantConfig, ...obj };
  setRestaurantConfig(loadedConfig);
  return loadedConfig;
}

export async function updateSystemSettings(updates) {
  let settings = await SystemSettings.findOne();
  if (!settings) {
    settings = new SystemSettings(updates);
  } else {
    settings.set(updates);
    if (updates.name || updates.contactEmail || updates.contactPhone || updates.address || updates.currencySymbol) {
      settings.restaurant = {
        ...(settings.restaurant || {}),
        ...(updates.name ? { name: updates.name } : {}),
        ...(updates.currencySymbol ? { currencySymbol: updates.currencySymbol } : {}),
        ...(updates.contactEmail ? { contactEmail: updates.contactEmail } : {}),
        ...(updates.contactPhone ? { contactPhone: updates.contactPhone } : {}),
        ...(updates.address ? { address: updates.address } : {})
      };
    }
    ["restaurant", "order", "bankTransfer", "reservation", "dining", "loyalty", "customMeal", "openingHours", "openingHourLines"].forEach(key => {
      if (updates[key] !== undefined || settings[key] !== undefined) {
        settings.markModified(key);
      }
    });
  }
  await settings.save();
  
  const obj = settings.toObject();
  if (obj.restaurant) {
    Object.assign(obj, obj.restaurant);
  }
  const updatedConfig = { ...restaurantConfig, ...obj };
  setRestaurantConfig(updatedConfig);
  return settings;
}
