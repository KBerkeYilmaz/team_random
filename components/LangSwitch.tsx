"use client";
import { Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition, type MouseEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { locales } from "@/config";
import { useRouter, usePathname } from "@/navigation";

function LangSwitch() {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [isPending, startTransition] = useTransition();

  const router = useRouter();
  const pathname = usePathname();

  const t = useTranslations("LangSwitch");

  const handleClose = (event: MouseEvent<HTMLButtonElement>) => {
    // `event.target` is typed as `EventTarget`; the clicked <Button> carries the locale in its
    // `value` attribute, so narrow to HTMLButtonElement to read it (runtime behavior unchanged).
    console.log((event.target as HTMLButtonElement).value);
    // `event.target.value` is a plain `string`, but since PR #129 switched
    // @/navigation to createSharedPathnamesNavigation (createNavigation since
    // next-intl 4, Phase 5), router.replace()'s `locale` is typed as the
    // `locales` union ("en" | "tr"). The <Button> `value`s below are
    // only ever those exact locales, so narrow to that union to satisfy the typed
    // router — a type-only change, runtime behavior is unchanged. (Fixes #135, the
    // production build break the #129 navigation retype left behind.)
    const nextLocale = (event.target as HTMLButtonElement)
      .value as (typeof locales)[number];
    startTransition(() => {
      router.replace(pathname, { locale: nextLocale });
    });
  };

  const languages = [
    {
      value: "en",
      label: "EN",
    },
    {
      value: "tr",
      label: "TR",
    },
  ];
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          className="flex justify-center dark:hover:bg-background/30"
          variant="outline"
          size="icon"
          role="combobox"
          aria-expanded={open}
        >
          <Globe strokeWidth={1.25} size={20} />
          <span className="sr-only">Toggle theme</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-fit p-0">
        <div
          onClick={(currentValue: any) => {
            // NOTE: this legacy handler param is actually the MouseEvent, not a value; typed as
            // `any` to preserve the original runtime behavior (avoids a no-overlap comparison error).
            setValue(currentValue === value ? "" : currentValue);
            setOpen(false);
          }}
          className="flex flex-col p-1"
        >
          {languages.map((lang, i) => {
            return (
              <Button
                key={i}
                className="font-normal"
                onClick={handleClose}
                value={lang.value}
                variant="ghost"
              >
                {lang.label}
              </Button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
export default LangSwitch;
