import { cargarProfesional } from "@lib/profesional";
import { zodResolver } from "@hookform/resolvers/zod";
import { updateCartAddress } from "@lib/stores/cart";
import { cargarCliente } from "@lib/cuenta";
import { tienda } from "@tiendas";
import type { StoreCart } from "@medusajs/types";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  nombrePais,
  AddressFields,
  type AddressValues,
  type CheckoutFormValues,
  type RegionCountry,
} from "./AddressFields";

const addressSchema = z.object({
  firstName: z.string().min(1, "Escribe tu nombre"),
  lastName: z.string().min(1, "Escribe tus apellidos"),
  address: z.string().min(1, "Escribe la dirección"),
  company: z.string(),
  postalCode: z
    .string()
    .regex(/^\d{5}$/, "El código postal tiene 5 cifras")
    .refine((cp) => !tienda.envios.zonasExcluidas.some((z) => cp.startsWith(z)), tienda.envios.textoExclusion),
  city: z.string().min(1, "Escribe la ciudad"),
  country: z.string().min(1, "Elige el país"),
  province: z.string(),
});

// Billing fields are bare strings — validated conditionally via superRefine
const billingSchema = z.object({
  firstName: z.string(),
  lastName: z.string(),
  address: z.string(),
  company: z.string(),
  postalCode: z.string(),
  city: z.string(),
  country: z.string(),
  province: z.string(),
});

/** NIF, NIE o CIF español (comprobación de formato). */
const NIF = /^([0-9]{8}[A-Z]|[XYZ][0-9]{7}[A-Z]|[ABCDEFGHJNPQRSUVW][0-9]{7}[0-9A-J])$/;

const formSchema = z
  .object({
    email: z
      .string()
      .min(1, "Escribe tu email")
      .refine(
        (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
        "Ese email no parece correcto",
      ),
    phone: z.string().min(9, "El transportista necesita un teléfono"),
    billingSameAsShipping: z.boolean(),
    shipping: addressSchema,
    billing: billingSchema,
    quiereFactura: z.boolean(),
    facturaNombre: z.string(),
    facturaNif: z.string(),
  })
  .superRefine(({ billingSameAsShipping, billing, quiereFactura, facturaNombre, facturaNif }, ctx) => {
    if (quiereFactura) {
      if (!facturaNombre.trim()) ctx.addIssue({ code: "custom", path: ["facturaNombre"], message: "Escribe el nombre o la razón social" });
      if (!NIF.test(facturaNif.toUpperCase().replace(/[\s-]/g, "")))
        ctx.addIssue({ code: "custom", path: ["facturaNif"], message: "Ese NIF no parece correcto" });
    }
    if (billingSameAsShipping) return;

    const required: [keyof typeof billing, string][] = [
      ["firstName", "Escribe tu nombre"],
      ["lastName", "Escribe tus apellidos"],
      ["address", "Escribe la dirección"],
      ["postalCode", "Escribe el código postal"],
      ["city", "Escribe la ciudad"],
      ["country", "Elige el país"],
    ];

    for (const [field, message] of required) {
      if (!billing[field].trim()) {
        ctx.addIssue({ code: "custom", path: ["billing", field], message });
      }
    }
  });

const EMPTY_ADDRESS: AddressValues = {
  firstName: "",
  lastName: "",
  address: "",
  company: "",
  postalCode: "",
  city: "",
  country: "",
  province: "",
};

function mapAddress(
  addr?: StoreCart["shipping_address"] | null,
): AddressValues {
  return {
    firstName: addr?.first_name ?? "",
    lastName: addr?.last_name ?? "",
    address: addr?.address_1 ?? "",
    company: addr?.company ?? "",
    postalCode: addr?.postal_code ?? "",
    city: addr?.city ?? "",
    country: addr?.country_code ?? "",
    province: addr?.province ?? "",
  };
}

function areSameAddress(
  a?: StoreCart["shipping_address"] | null,
  b?: StoreCart["billing_address"] | null,
): boolean {
  if (!a || !b) return false;
  return (
    a.first_name === b.first_name &&
    a.last_name === b.last_name &&
    a.address_1 === b.address_1 &&
    a.postal_code === b.postal_code &&
    a.city === b.city
  );
}

interface ShippingAddressStepProps {
  cart: StoreCart | null;
  countries: RegionCountry[];
  countryCode: string;
  mode: "edit" | "read";
  onContinue?: () => void;
  onEdit?: () => void;
}

const CheckCircle = () => (
  <span className="inline-flex items-center justify-center w-5 h-5 bg-acento rounded-full shrink-0">
    <svg
      className="w-3 h-3 text-white"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2 6l3 3 5-5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </span>
);

const ReadOnlyView = ({
  cart,
  onEdit,
}: {
  cart: StoreCart;
  onEdit?: () => void;
}) => {
  const shipping = cart.shipping_address;
  const billing = cart.billing_address;
  const isBillingSame = areSameAddress(shipping, billing);

  const shippingLines = [
    shipping?.first_name && shipping?.last_name
      ? `${shipping.first_name} ${shipping.last_name}`
      : null,
    shipping?.address_1 ?? null,
    shipping?.postal_code && shipping?.city
      ? `${shipping.postal_code}, ${shipping.city}`
      : null,
    shipping?.country_code ? nombrePais(shipping.country_code) : null,
  ].filter(Boolean) as string[];

  const billingLines = isBillingSame
    ? null
    : [
        billing?.first_name && billing?.last_name
          ? `${billing.first_name} ${billing.last_name}`
          : null,
        billing?.address_1 ?? null,
        billing?.postal_code && billing?.city
          ? `${billing.postal_code}, ${billing.city}`
          : null,
        billing?.country_code ? nombrePais(billing.country_code) : null,
      ].filter(Boolean) as string[];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="paso-titulo flex items-center gap-2">
          Envío
          <CheckCircle />
        </h2>
        <button
          type="button"
          onClick={onEdit}
          className="text-sm underline"
        >
          Cambiar
        </button>
      </div>

      <div className="grid gap-6 text-[15px] sm:grid-cols-3">
        <div>
          <p className="font-medium mb-2">Dirección de envío</p>
          {shippingLines.map((line, i) => (
            <p key={i} className="text-suave">
              {line}
            </p>
          ))}
        </div>

        <div>
          <p className="font-medium mb-2">Contacto</p>
          {cart.email && <p className="text-suave">{cart.email}</p>}
        </div>

        <div>
          <p className="font-medium mb-2">Facturación</p>
          {isBillingSame ? (
            <p className="text-suave">
              La misma que la de envío.
            </p>
          ) : (
            billingLines?.map((line, i) => (
              <p key={i} className="text-suave">
                {line}
              </p>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export const ShippingAddressStep = ({
  cart,
  countries,
  countryCode,
  mode,
  onContinue,
  onEdit,
}: ShippingAddressStepProps) => {
  const [submitError, setSubmitError] = useState("");
  const cartInitialized = useRef(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      phone: "",
      billingSameAsShipping: true,
      shipping: { ...EMPTY_ADDRESS, country: countryCode },
      billing: { ...EMPTY_ADDRESS },
      quiereFactura: false,
      facturaNombre: "",
      facturaNif: "",
    },
  });

  // Populate form from saved cart address on first load / after refresh
  useEffect(() => {
    if (!cart || cartInitialized.current) return;
    cartInitialized.current = true;

    const shipping = cart.shipping_address;
    if (!shipping?.first_name) {
      // Sin dirección en la cesta: si tiene cuenta, rellenamos con sus datos y su dirección guardada.
      Promise.all([cargarCliente(), cargarProfesional()]).then(([c, pro]) => {
        if (!c) return;
        const a = c.addresses?.find((x) => x.is_default_shipping) ?? c.addresses?.[0];
        reset({
          email: c.email ?? "",
          phone: a?.phone ?? c.phone ?? "",
          billingSameAsShipping: true,
          shipping: a ? mapAddress(a as any) : { ...EMPTY_ADDRESS, firstName: c.first_name ?? "", lastName: c.last_name ?? "", country: countryCode },
          billing: { ...EMPTY_ADDRESS },
          // Un profesional lleva siempre factura con los datos de su negocio.
          quiereFactura: pro?.estado === "aprobada",
          facturaNombre: pro?.estado === "aprobada" ? (pro.negocio ?? "") : "",
          facturaNif: pro?.estado === "aprobada" ? (pro.nif ?? "") : "",
        });
      });
      return;
    }

    const billing = cart.billing_address;
    const billingSame =
      !billing?.first_name || areSameAddress(shipping, billing);

    const f = (cart.metadata as any)?.facturacion as { nif?: string; nombre?: string } | undefined;
    reset({
      email: cart.email ?? "",
      phone: shipping.phone ?? "",
      billingSameAsShipping: billingSame,
      shipping: mapAddress(shipping),
      billing: billingSame ? mapAddress(shipping) : mapAddress(billing),
      quiereFactura: Boolean(f?.nif),
      facturaNombre: f?.nombre ?? "",
      facturaNif: f?.nif ?? "",
    });
  }, [cart, reset]);

  const billingSameAsShipping = watch("billingSameAsShipping");
  const quiereFactura = watch("quiereFactura");

  const onSubmit = async (data: CheckoutFormValues) => {
    setSubmitError("");
    try {
      const shippingAddress = {
        first_name: data.shipping.firstName,
        last_name: data.shipping.lastName,
        address_1: data.shipping.address,
        company: data.shipping.company || undefined,
        postal_code: data.shipping.postalCode,
        city: data.shipping.city,
        country_code: data.shipping.country,
        province: data.shipping.province || undefined,
        phone: data.phone || undefined,
      };

      await updateCartAddress({
        email: data.email,
        shipping_address: shippingAddress,
        billing_address: data.billingSameAsShipping
          ? shippingAddress
          : {
              first_name: data.billing.firstName,
              last_name: data.billing.lastName,
              address_1: data.billing.address,
              company: data.billing.company || undefined,
              postal_code: data.billing.postalCode,
              city: data.billing.city,
              country_code: data.billing.country,
              province: data.billing.province || undefined,
            },
        facturacion: data.quiereFactura
          ? { nombre: data.facturaNombre.trim(), nif: data.facturaNif.toUpperCase().replace(/[\s-]/g, "") }
          : null,
      });

      onContinue?.();
    } catch (error) {
      console.error("Failed to update shipping address:", error);
      setSubmitError("No se pudo guardar la dirección. Inténtalo de nuevo.");
    }
  };

  if (mode === "read" && cart) {
    return <ReadOnlyView cart={cart} onEdit={onEdit} />;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <h2 className="paso-titulo mb-6">1. Envío</h2>

      <div className="space-y-4">
        <AddressFields
          prefix="shipping"
          register={register}
          errors={errors.shipping ?? {}}
          countries={countries}
        />

        {/* Billing same as shipping */}
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            {...register("billingSameAsShipping")}
            className="h-5 w-5 accent-[var(--t-tinta)]"
          />
          <span className="text-[15px]">Usar la misma dirección para la factura</span>
        </label>

        {/* Email / Teléfono */}
        <div className="grid gap-x-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Email</span>
            <input type="email" autoComplete="email" {...register("email")} className={`campo ${errors.email ? "campo-error" : ""}`} />
            <span className={`mt-1 block min-h-4 text-xs ${errors.email ? "text-red-700" : "text-suave"}`}>
              {errors.email?.message ?? "Para la confirmación. Si no terminas el pedido, te recordamos la cesta una sola vez."}
            </span>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Teléfono</span>
            <input type="tel" autoComplete="tel" {...register("phone")} className={`campo ${errors.phone ? "campo-error" : ""}`} />
            <span className={`mt-1 block min-h-4 text-xs ${errors.phone ? "text-red-700" : "text-suave"}`}>{errors.phone?.message ?? "Solo para el transportista."}</span>
          </label>
        </div>

        {/* Billing address section */}
        {!billingSameAsShipping && (
          <div className="pt-4 border-t border-gray-200">
            <h3 className="text-lg font-semibold mb-4">Dirección de facturación</h3>
            <AddressFields
              prefix="billing"
              register={register}
              errors={errors.billing ?? {}}
              countries={countries}
            />
          </div>
        )}

        {/* Factura con NIF */}
        <div className="rounded-md border border-linea">
          <label className="flex cursor-pointer select-none items-center gap-2 px-4 py-3.5">
            <input type="checkbox" {...register("quiereFactura")} className="h-5 w-5 accent-[var(--t-tinta)]" />
            <span className="text-[15px]">Necesito factura con NIF (empresa o autónomo)</span>
          </label>
          {quiereFactura && (
            <div className="grid gap-x-4 px-4 pb-2 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Nombre o razón social</span>
                <input autoComplete="organization" {...register("facturaNombre")} className={`campo ${errors.facturaNombre ? "campo-error" : ""}`} />
                <span className="error block">{errors.facturaNombre?.message ?? ""}</span>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">NIF / CIF</span>
                <input {...register("facturaNif")} className={`campo uppercase ${errors.facturaNif ? "campo-error" : ""}`} />
                <span className={`mt-1 block min-h-4 text-xs ${errors.facturaNif ? "text-red-700" : "text-suave"}`}>
                  {errors.facturaNif?.message ?? "La factura irá a la dirección de facturación."}
                </span>
              </label>
            </div>
          )}
        </div>

        {submitError && (
          <p className="text-sm text-red-700">{submitError}</p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="btn-oscuro"
        >
          {isSubmitting ? "Guardando…" : "Continuar"}
        </button>
      </div>
    </form>
  );
};
