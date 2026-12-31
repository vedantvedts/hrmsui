import axios from 'axios';
import config from '../environment/config';
import { authHeader } from './auth.header';
import { authenticationDetails } from './admin.service';

const API_URL = config.API_URL;

const ROLE_STORAGE_KEYS = ["roles", "hindiRoleMap"];

const clearRoleStorage = () => {
  ROLE_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
};

const getUserData = (response) => {
  if (response?.data && typeof response.data === "object") {
    return { ...response, ...response.data };
  }
  return response ?? {};
};

const storeRoles = (userData) => {
  const roles = Array.isArray(userData.roles)
    ? userData.roles
    : (Array.isArray(userData.roleNames) ? userData.roleNames : []);
  const hindiRoles = Array.isArray(userData.hindiRoles)
    ? userData.hindiRoles
    : (Array.isArray(userData.hindiRoleNames) ? userData.hindiRoleNames : []);
  const hindiRoleMap = {};

  roles.forEach((role, index) => {
    if (hindiRoles[index] !== undefined) {
      hindiRoleMap[role] = hindiRoles[index];
    }
  });

  localStorage.setItem("roles", JSON.stringify(roles));
  localStorage.setItem("hindiRoleMap", JSON.stringify(hindiRoleMap));
};

export const login = async (username, password) => {
  try {
    const normalizedUsername = username.trim();
    clearRoleStorage();

    const loginData = {
      username: normalizedUsername,
      password,
      timestamp: new Date().toISOString(),
    };

    const response = await authenticationDetails(loginData);
    const authData = response?.data;

    // Default password: JWT is required for the change-password API.
    if (authData?.statusCode === "DEFAULT_PASSWORD") {
      if (!authData.token) {
        throw new Error(
          "Authentication succeeded, but no token was returned for changing your password."
        );
      }

      localStorage.setItem(
        "user",
        JSON.stringify({
          token: authData.token,
          username: normalizedUsername,
        })
      );

      localStorage.setItem("username", normalizedUsername);

      return authData;
    }

    if (!authData?.token) {
      throw new Error(
        authData?.message ||
        "We couldn't sign you in. Please try again."
      );
    }

    // Save the authenticated session before checking the login code.
    localStorage.setItem(
      "user",
      JSON.stringify({
        token: authData.token,
        username: normalizedUsername,
      })
    );

    localStorage.setItem("username", normalizedUsername);
    // Existing normal-login logic remains unchanged.
    const emp = await getUserDetails(normalizedUsername);

    if (!emp) {
      throw new Error(
        "Your login was successful, but we couldn't load your employee details. Please contact your administrator."
      );
    }

    const userData = getUserData(emp);
    localStorage.setItem("loginId", userData.loginId ?? "");
    localStorage.setItem("empId", userData.empId ?? "");
    localStorage.setItem("empName", userData.empName ?? "");
    localStorage.setItem("roleName", userData.roleName ?? "");
    localStorage.setItem("designationCode", userData.empDesigName ?? "");
    localStorage.setItem("title", userData.title ?? "");
    localStorage.setItem("salutation", userData.salutation ?? "");
    localStorage.setItem("roleId", userData.roleId ?? "");
    localStorage.setItem("hindiEmpDesigName", userData.hindiEmpDesigName ?? "");
    localStorage.setItem("hindiEmpName", userData.hindiEmpName ?? "");
    localStorage.setItem("hindiRoleName", userData.hindiRoleName ?? "");
    localStorage.setItem("hindiSalutation", userData.hindiSalutation ?? "");
    localStorage.setItem("hindiTitle", userData.hindiTitle ?? "");
    localStorage.setItem("isGroup", userData.isGroup ?? "");

    storeRoles(userData);

    await customAuditStampingLogin(normalizedUsername);

    return authData;
  } catch (error) {
    console.error("Error occurred in login:", error);
    throw error;
  }
};


export const setLocalStorageData = async (username) => {
  if (!username) {
    throw new Error('No user found');
  }

  try {
    clearRoleStorage();

    const emp = await getUserDetails(username);
    const userData = getUserData(emp);

    localStorage.setItem('loginId', userData.loginId ?? "");
    localStorage.setItem('empId', userData.empId ?? "");
    localStorage.setItem('empName', userData.empName ?? "");
    localStorage.setItem('roleName', userData.roleName ?? "");
    localStorage.setItem('designationCode', userData.empDesigName ?? "");
    localStorage.setItem('title', userData.title ?? "");
    localStorage.setItem('roleId', userData.roleId ?? "");
    localStorage.setItem("salutation", userData.salutation ?? "");
    localStorage.setItem("hindiEmpDesigName", userData.hindiEmpDesigName ?? "");
    localStorage.setItem("hindiEmpName", userData.hindiEmpName ?? "");
    localStorage.setItem("hindiRoleName", userData.hindiRoleName ?? "");
    localStorage.setItem("hindiSalutation", userData.hindiSalutation ?? "");
    localStorage.setItem("hindiTitle", userData.hindiTitle ?? "");
    localStorage.setItem("isGroup", userData.isGroup ?? "");
    localStorage.setItem("username", userData.username ?? "");

    storeRoles(userData);

    await customAuditStampingLogin(username);

  } catch (error) {
    console.error('Error occurred in setLocalStorageData()', error);
    throw error;
  }
};

export const logout = async (logoutType) => {
  const user = getCurrentUser();
  if (user && user.username) {
    try {
      await customAuditStampingLogout(user.username, logoutType);
      clearRoleStorage();
    } catch (error) {
      console.error('Error occurred in logout:', error);
      throw error;
    }
  } else {
    localStorage.clear();
  }
};

export const getCurrentUser = () => {
  return JSON.parse(localStorage.getItem('user'));
};

export const getUserDetails = async (username) => {
  if (!username) {
    throw new Error('No user found');
  } try {
    return (await axios.get(`${API_URL}api/master/getUser/${username}`, { headers: { 'Content-Type': 'application/json', ...authHeader() } })).data;
  } catch (error) {
    console.error('Error occurred in getUserDetails():', error);
    throw error;
  }
};

export const customAuditStampingLogin = async (username) => {
  if (!username) {
    throw new Error('No user found');
  }

  try {
    const response = await axios.post(
      `${API_URL}api/admin/custom-audit-stamping-login`,
      username,
      { headers: { 'Content-Type': 'application/json', ...authHeader() } }
    );
    return response.data;
  } catch (error) {
    console.error('Error occurred in customAuditStampingLogin:', error);
    throw error;
  }
};

export const customAuditStampingLogout = async (username, logoutType) => {
  if (!username) {
    throw new Error('No user found');
  }

  try {
    const response = await axios.post(
      `${API_URL}api/admin/custom-audit-stamping-logout`,
      { username, logoutType },
      { headers: { 'Content-Type': 'application/json', ...authHeader() } }
    );
    return response.data;
  } catch (error) {
    console.error('Error occurred in customAuditStampingLogout:', error);
    throw error;
  }
}


export const getLicense = async () => {
  const response = await axios.get(
    `${API_URL}api/admin/get-license`,
    {
      headers: {
        "Content-Type": "application/json",
      },
      timeout: 15000,
    }
  );

  // The API must return an actual Boolean.
  // HTTP/network errors will be thrown to the caller.
  if (typeof response.data !== "boolean") {
    throw new Error("Invalid response from license server");
  }

  return response.data;
};
