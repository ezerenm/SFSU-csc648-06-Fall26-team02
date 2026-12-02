// m5 robot only view for /live
// for the demo we only show hte robot proxy phone

/** M5 robot only view, returns true when this phone should be drawn on /live */

export function isPhoneShownInView(phoneDeviceId: string, robotOnlyIsOn: boolean, robotPhoneDeviceId: string | null): boolean {

    if (robotOnlyIsOn === false) {

        return true;

    }
    // normal view, where every phone is shown

    if (robotPhoneDeviceId === null) {

        return false;

    }
    // robot only but there is no robot yet, so it shows nothing

    if (phoneDeviceId === robotPhoneDeviceId) {

        return true;

    }
    // this is the robot phone so keep it

    return false;
    // any other phone is hidden (the visitor)
}