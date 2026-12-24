"use client";
import { Home, Menu } from "lucide-react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { permanentMarker } from "@/app/fonts";
import { Button } from "@/components/ui/button";
import {
  SheetTrigger,
  SheetContent,
  Sheet,
  SheetClose,
} from "@/components/ui/sheet";
import { useSession } from "@/lib/auth-client";
import { Link } from "@/navigation";

import LangSwitch from "./LangSwitch";
import { ModeToggle } from "./ModeToggle";
import { Separator } from "./ui/separator";

export const Navbar = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const { data: session } = useSession();
  const pathname = usePathname();

  const changeBackground = () => {
    if (window.scrollY >= 80) {
      setIsScrolled(true);
    } else {
      setIsScrolled(false);
    }
  };

  useEffect(() => {
    window.addEventListener("scroll", changeBackground);

    return () => {
      window.removeEventListener("scroll", changeBackground);
    };
  }, []);

  if (pathname.includes("/dashboard")) {
    return null;
  }

  return (
    <nav
      className={`fixed z-50 flex w-full items-center justify-center will-change-auto`}
    >
      <div
        className={`flex w-full  items-center justify-between bg-background px-8 py-4 shadow-lg transition-all duration-500 dark:bg-background dark:shadow-sm dark:shadow-foreground/20 md:grid-cols-3 ${
          isScrolled &&
          "mx-6 mt-6 rounded-[50px] opacity-90 backdrop-blur-sm lg:bg-transparent lg:shadow-none lg:backdrop-blur-none dark:lg:bg-transparent dark:lg:shadow-none dark:lg:backdrop-blur-none"
        }`}
      >
        <div className="relative flex grow items-center gap-2 transition-all">
          <Link href="/">
            {/* <Image
              src={"/images/logos/logodef.png"}
              width={100}
              height={50}
              alt="logo"
              className="absolute -bottom-14 -left-6 lg:left-0"
              priority="true"
            /> */}
            {/* <h2 className="text-3xl text-center dark:bg-white rounded-lg dark:text-black text-white bg-blue-500">
              {"<?/>"}
            </h2> */}
            {/* <span className="absolute -bottom-4 left-20 hidden text-base font-bold tracking-wider lg:block">
              TEAM RANDOM
            </span> */}
            <span className="sm:text-md text-sm font-bold">TEAM RANDOM</span>
          </Link>
        </div>
        <div
          className={`hidden 
          grow 
          animate-fadeIn 
          justify-center 
          gap-4 
          md:flex 
          ${permanentMarker.className} 
          3xl:text-3xl 
          relative 
          text-lg 
          transition-all
          delay-75
          duration-300
          lg:text-2xl
          `}
        >
          <Link
            className={`transition-all duration-200 hover:text-orange-500/90 dark:hover:text-primary/90 `}
            href="/"
          >
            Home
          </Link>
          {/* AUDIT #179: the About ("About Us") and Login links were removed
              with their routes — the owner wants the live site to start simple
              while the new landing is built. Signed-out visitors now see only
              Home; the signed-in Dashboard link stays (the dashboard layout is
              still the real admin gate — this link is a UX hint only). */}
          {session && (
            <Link
              className="animate-fadeIn transition-all duration-200 hover:text-orange-500/90 dark:hover:text-primary/90"
              href="/dashboard"
            >
              Dashboard
            </Link>
          )}
        </div>
        <div className="hidden grow justify-end gap-2 md:flex">
          <LangSwitch />
          <ModeToggle />
        </div>
        <div className="flex grow justify-end gap-2 md:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <Button className="lg:hidden" size="icon" variant="outline">
                <Menu className="h-6 w-6" />
                <span className="sr-only">Toggle navigation menu</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="right">
              <div className="mb-4 mt-6 flex justify-between px-2">
                <SheetClose asChild>
                  <Link className="flex items-center gap-2" href="/">
                    <Home />
                  </Link>
                </SheetClose>
                <div className="flex gap-4">
                  <LangSwitch />
                  <ModeToggle />
                </div>
              </div>
              {/* <Separator /> */}
              <div
                className={`grid w-full p-4  ${permanentMarker.className} text-3xl `}
              >
                <SheetClose asChild>
                  <Link
                    className="px-4 py-4  transition-all duration-200 hover:text-orange-500/90 dark:hover:text-primary/90"
                    href="/"
                  >
                    Home
                  </Link>
                </SheetClose>
                {/* AUDIT #179: the mobile "About" and "Login" links were removed
                    with their routes (see the desktop note above). The separator
                    now renders only alongside the signed-in Dashboard link, so a
                    signed-out visitor doesn't get a dangling divider under Home. */}
                {session && (
                  <>
                    <Separator />
                    <Link
                      className="px-4 py-4  transition-all duration-200 hover:text-orange-500/90 dark:hover:text-primary/90"
                      href="/dashboard"
                    >
                      <SheetClose>Dashboard</SheetClose>
                    </Link>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </nav>
  );
};
