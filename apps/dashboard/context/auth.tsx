import React, { ReactNode, useCallback, useEffect, useState } from 'react'

import TokenService from '@/lib/TokenService';

const AuthStateContext = React.createContext<AuthState | null>(null);
const AuthDataUpdateContext = React.createContext<UpdateInterface | null>(null);

type AuthState = {
    email: string | undefined,
    authData: AuthData | undefined | null,
    tempEmail: string | undefined,
    userType: UserType | undefined
}

type UpdateInterface = {
    updateTempEmail: (email: string) => void,
    updateAuthData: (data: AuthData) => void,
    setUserType(value: UserType): void
}

export function AuthProvider({ children }: { children: ReactNode }) {

    // Every page mounts its own provider, so start from the last known session instead of
    // blanking the header on each navigation.
    const known = TokenService.getAuthData()
    const [tempEmail, setTempEmail] = React.useState<string | undefined>()
    const [authData, setAuthData] = React.useState<AuthData | undefined | null>(known)

    const [userType, setUserType] = React.useState<UserType | undefined>(known ? UserType.AuthenticatedUser : undefined)

    const refreshSession = () => {
        void TokenService.loadSession().then(data => {
            setAuthData(data ?? null)
            setUserType(data ? UserType.AuthenticatedUser : UserType.NotAuthenticatedUser)
        // A failed check says nothing about the session, so keep what is known rather than
        // showing the user as signed out; the sign-in page still gets its form.
        }).catch(() => setAuthData(previous => previous ?? null))
    }
    useEffect(refreshSession, [])

    const updateFns: UpdateInterface = {
        updateTempEmail: useCallback((email) => {
            setTempEmail(email)
        }, []),
        updateAuthData: useCallback(async (data) => {
            // Known straight away, so the next page has the email even if the session check fails.
            TokenService.setAuthData(data)
            setAuthData(data)
            setUserType(UserType.AuthenticatedUser)
            refreshSession()
        }, []),
        setUserType: useCallback((userType: UserType) => setUserType(userType), [userType]),
    };

    return (
        <AuthStateContext.Provider value={{ email: authData?.email, authData, tempEmail, userType }}>
            <AuthDataUpdateContext.Provider value={updateFns}>
                {children}
            </AuthDataUpdateContext.Provider>
        </AuthStateContext.Provider>
    )
}

export function useAuthState(): AuthState {
    const data = React.useContext(AuthStateContext);

    if (!data) {
        throw new Error('useAuthState must be used within a AuthStateProvider');
    }

    return data;
}


export function useAuthDataUpdate(): UpdateInterface {
    const updateFns = React.useContext(AuthDataUpdateContext);

    if (!updateFns) {
        throw new Error('useAuthDataUpdate must be used within a AuthDataProvider');
    }

    return updateFns;
}

export type AuthData = {
    email?: string,
}

export enum UserType {
    NotAuthenticatedUser = 'NotAuthenticatedUser',
    AuthenticatedUser = 'main'
}
