'use client';

import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslations } from 'next-intl';
import { toast } from 'react-toastify';
import {
  useCreateCourtMutation,
  useDeleteCourtMutation,
  useGetCitiesLookupQuery,
  useGetCourtsQuery,
  useUpdateCourtMutation,
} from '@/lib/features/courts/api';
import { CitySelect } from '@/components/dashboard/city-select';
import { DataTable } from '@/components/dashboard/data-table';
import { DashboardModal } from '@/components/dashboard/dashboard-modal';
import { FilterSelect } from '@/components/dashboard/filter-select';
import { FilterFormRow } from '@/components/dashboard/filter-form-row';
import { Pagination } from '@/components/dashboard/pagination';

type CreateCourtFormValues = {
  name: string;
  cityId: string;
};

type EditCourtFormValues = {
  name: string;
};

type CourtFiltersFormValues = {
  cityId: string;
  courtId: string;
};

function EditIcon() {
  return (
    <svg viewBox='0 0 24 24' className='h-4 w-4' fill='none' stroke='currentColor' strokeWidth='2'>
      <path d='M12 20h9' />
      <path d='M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z' />
    </svg>
  );
}

function DeleteIcon() {
  return (
    <svg viewBox='0 0 24 24' className='h-4 w-4' fill='none' stroke='currentColor' strokeWidth='2'>
      <path d='M3 6h18' />
      <path d='M8 6V4h8v2' />
      <path d='M19 6l-1 14H6L5 6' />
      <path d='M10 11v6' />
      <path d='M14 11v6' />
    </svg>
  );
}

export function CourtsPageClient() {
  const t = useTranslations('Pages');
  const createCourtSchema = z.object({
    name: z.string().trim().min(1, t('courtNameRequired')),
    cityId: z.string().min(1, t('cityRequired')),
  });
  const editCourtSchema = z.object({
    name: z.string().trim().min(1, t('courtNameRequired')),
  });
  const [pageIndex, setPageIndex] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [cityId, setCityId] = useState('');
  const [courtId, setCourtId] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingCourt, setEditingCourt] = useState<{ id: string; name: string } | null>(null);
  const [courtToDelete, setCourtToDelete] = useState<{ id: string; name: string } | null>(null);

  const {
    data: courtsResponse,
    isLoading,
    isError,
  } = useGetCourtsQuery({
    pageIndex,
    pageSize,
    ...(cityId ? { cityId } : {}),
    ...(courtId ? { courtId } : {}),
  });
  const courts = courtsResponse?.data ?? [];
  const { data: citiesResponse } = useGetCitiesLookupQuery();
  const cities = citiesResponse ?? [];
  const cityNameByCourtId = useMemo(() => {
    const map = new Map<string, string>();
    for (const city of cities) {
      for (const court of city.courts ?? []) {
        map.set(court.id, city.name);
      }
    }
    return map;
  }, [cities]);
  const filtersForm = useForm<CourtFiltersFormValues>({
    defaultValues: {
      cityId: '',
      courtId: '',
    },
  });
  const selectedCityId = filtersForm.watch('cityId');
  const courtOptions = useMemo(() => {
    const selectedCity = cities.find((city) => city.id === selectedCityId);
    const source = selectedCity ? [selectedCity] : cities;
    const map = new Map<string, string>();
    for (const city of source) {
      for (const court of city.courts ?? []) {
        map.set(court.id, court.name);
      }
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [cities, selectedCityId]);

  useEffect(() => {
    setPageIndex(1);
  }, [pageSize]);

  const handleSearch = filtersForm.handleSubmit((values) => {
    setCityId(values.cityId);
    setCourtId(values.courtId);
    setPageIndex(1);
  });

  const [createCourt, { isLoading: isCreatingCourt }] = useCreateCourtMutation();
  const [updateCourt, { isLoading: isUpdatingCourt }] = useUpdateCourtMutation();
  const [deleteCourt, { isLoading: isDeletingCourt }] = useDeleteCourtMutation();

  const isMutating = isCreatingCourt || isUpdatingCourt || isDeletingCourt;

  const createForm = useForm<CreateCourtFormValues>({
    defaultValues: {
      name: '',
      cityId: '',
    },
    resolver: zodResolver(createCourtSchema),
  });

  const editForm = useForm<EditCourtFormValues>({
    defaultValues: {
      name: '',
    },
    resolver: zodResolver(editCourtSchema),
  });

  const openCreateModal = () => {
    createForm.reset({ name: '', cityId: '' });
    setIsCreateModalOpen(true);
  };

  const closeCreateModal = () => {
    setIsCreateModalOpen(false);
    createForm.reset({ name: '', cityId: '' });
  };

  const handleCreateCourt = createForm.handleSubmit(async (values) => {
    const name = values.name.trim();

    try {
      await createCourt({ name, cityId: values.cityId }).unwrap();
      toast.success(t('courtCreatedSuccess'));
      closeCreateModal();
    } catch {
      toast.error(t('courtCreateFailed'));
    }
  });

  const startEditCourt = (courtId: string, currentName: string) => {
    setEditingCourt({ id: courtId, name: currentName });
    editForm.reset({ name: currentName });
  };

  const closeEditModal = () => {
    setEditingCourt(null);
    editForm.reset({ name: '' });
  };

  const handleEditCourt = editForm.handleSubmit(async (values) => {
    if (!editingCourt) return;

    const name = values.name.trim();

    try {
      await updateCourt({ id: editingCourt.id, name }).unwrap();
      toast.success(t('courtUpdatedSuccess'));
      closeEditModal();
    } catch {
      toast.error(t('courtUpdateFailed'));
    }
  });

  const handleDeleteCourt = async () => {
    if (!courtToDelete) return;
    try {
      await deleteCourt({ id: courtToDelete.id }).unwrap();
      setCourtToDelete(null);
      toast.success(t('courtDeletedSuccess'));
    } catch {
      toast.error(t('courtDeleteFailed'));
    }
  };

  return (
    <main>
      <div className='flex items-center justify-between gap-3'>
        <h1 className='text-2xl font-bold text-[#1a2f52]'>{t('courtsTitle')}</h1>
        <button
          type='button'
          onClick={openCreateModal}
          className='rounded-lg bg-[#245ce2] px-3 py-2 text-sm font-semibold text-white hover:bg-[#1f4fd0]'
        >
          {t('addCourt')}
        </button>
      </div>

      <div className='mt-4'>
        <FilterFormRow
          onSubmit={handleSearch}
          submitLabel={t('search')}
          className='md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]'
        >
          <Controller
            control={filtersForm.control}
            name='cityId'
            render={({ field }) => (
              <FilterSelect
                value={field.value}
                onChange={(value) => {
                  field.onChange(value);
                  filtersForm.setValue('courtId', '');
                }}
                placeholder={t('filterByCity')}
                clearLabel={t('clear')}
                options={cities.map((city) => ({ value: city.id, label: city.name }))}
              />
            )}
          />
          <Controller
            control={filtersForm.control}
            name='courtId'
            render={({ field }) => (
              <FilterSelect
                value={field.value}
                onChange={field.onChange}
                placeholder={t('court')}
                clearLabel={t('clear')}
                options={courtOptions.map((court) => ({ value: court.id, label: court.name }))}
              />
            )}
          />
        </FilterFormRow>

        {isLoading ? (
          <div className='rounded-xl border border-[#d8e2f3] bg-white p-4 text-sm text-[#5d6f8f]'>{t('loading')}</div>
        ) : isError ? (
          <div className='rounded-xl border border-[#f2ccd5] bg-[#fff5f8] p-4 text-sm text-[#a13c52]'>{t('failedToLoad')}</div>
        ) : courts.length === 0 ? (
          <div className='rounded-xl border border-[#d8e2f3] bg-white p-4 text-sm text-[#5d6f8f]'>{t('noCourtsFound')}</div>
        ) : (
          <>
            <DataTable
              columns={[
                { key: 'name', header: t('name') },
                { key: 'city', header: t('city') },
                { key: 'action', header: t('action') },
              ]}
              rows={courts.map((court) => ({
                key: court.id,
                cells: [
                  court.name,
                  cityNameByCourtId.get(court.id) ?? '-',
                  <div key={`${court.id}-actions`} className='flex flex-wrap items-center justify-center gap-2'>
                    <button
                      type='button'
                      onClick={() => startEditCourt(court.id, court.name)}
                      disabled={isMutating}
                      title={t('edit')}
                      aria-label={t('edit')}
                      className='inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#d3def2] bg-[#f7faff] text-[#30415d] disabled:opacity-60'
                    >
                      <EditIcon />
                    </button>
                    <button
                      type='button'
                      onClick={() => setCourtToDelete({ id: court.id, name: court.name })}
                      disabled={isMutating}
                      title={t('delete')}
                      aria-label={t('delete')}
                      className='inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#f1d4dd] bg-[#fff7fa] text-[#b53f58] disabled:opacity-60'
                    >
                      <DeleteIcon />
                    </button>
                  </div>,
                ],
              }))}
            />
            <Pagination
              pageIndex={courtsResponse?.pageIndex ?? pageIndex}
              totalPages={courtsResponse?.totalPages ?? 1}
              totalCount={courtsResponse?.totalCount ?? courts.length}
              onPageChange={setPageIndex}
              pageSize={pageSize}
              onPageSizeChange={setPageSize}
              resultsLabel={t('results')}
              ofLabel={t('of')}
              prevLabel={t('prev')}
              nextLabel={t('next')}
              previousPageAriaLabel={t('previousPage')}
              nextPageAriaLabel={t('nextPage')}
              pageSuffixLabel={t('page')}
            />
          </>
        )}
      </div>

      <DashboardModal
        open={isCreateModalOpen}
        title={t('addCourt')}
        onClose={closeCreateModal}
        closeLabel={t('closeDialog')}
      >
        <form onSubmit={handleCreateCourt} className='space-y-3'>
          <div>
            <input
              {...createForm.register('name')}
              className='w-full rounded-lg border border-[#d8e2f3] bg-white px-3 py-2 text-sm text-[#314866] outline-none ring-[#245ce2] focus:ring-2'
              placeholder={t('courtName')}
            />
            {createForm.formState.errors.name ? (
              <p className='mt-1 text-xs text-[#b53f58]'>{createForm.formState.errors.name.message}</p>
            ) : null}
          </div>
          <div>
            <Controller
              control={createForm.control}
              name='cityId'
              render={({ field }) => (
                <CitySelect
                  cities={cities}
                  value={field.value}
                  onChange={field.onChange}
                  placeholder={t('selectCity')}
                  className='w-full rounded-lg border border-[#d8e2f3] bg-white px-3 py-2 text-sm text-[#314866] outline-none ring-[#245ce2] focus:ring-2'
                  disabled={isMutating}
                />
              )}
            />
            {createForm.formState.errors.cityId ? (
              <p className='mt-1 text-xs text-[#b53f58]'>{createForm.formState.errors.cityId.message}</p>
            ) : null}
          </div>
          <div className='flex justify-end gap-2'>
            <button
              type='button'
              onClick={closeCreateModal}
              className='rounded-lg border border-[#d8e2f3] bg-white px-3 py-2 text-sm text-[#314866]'
            >
              {t('cancel')}
            </button>
            <button
              type='submit'
              disabled={isMutating}
              className='rounded-lg bg-[#245ce2] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60'
            >
              {t('addCourt')}
            </button>
          </div>
        </form>
      </DashboardModal>

      <DashboardModal
        open={Boolean(editingCourt)}
        title={editingCourt ? `${t('edit')}: ${editingCourt.name}` : t('edit')}
        onClose={closeEditModal}
        closeLabel={t('closeDialog')}
      >
        <form onSubmit={handleEditCourt} className='space-y-3'>
          <div>
            <input
              {...editForm.register('name')}
              className='w-full rounded-lg border border-[#d8e2f3] bg-white px-3 py-2 text-sm text-[#314866] outline-none ring-[#245ce2] focus:ring-2'
              placeholder={t('courtName')}
            />
            {editForm.formState.errors.name ? (
              <p className='mt-1 text-xs text-[#b53f58]'>{editForm.formState.errors.name.message}</p>
            ) : null}
          </div>
          <div className='flex justify-end gap-2'>
            <button
              type='button'
              onClick={closeEditModal}
              className='rounded-lg border border-[#d8e2f3] bg-white px-3 py-2 text-sm text-[#314866]'
            >
              {t('cancel')}
            </button>
            <button
              type='submit'
              disabled={isMutating}
              className='rounded-lg bg-[#245ce2] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60'
            >
              {t('edit')}
            </button>
          </div>
        </form>
      </DashboardModal>

      <DashboardModal
        open={Boolean(courtToDelete)}
        title={t('deleteCourtTitle')}
        onClose={() => setCourtToDelete(null)}
        closeLabel={t('closeDialog')}
      >
        <p className='text-sm text-[#4e648c]'>
          {t.rich('confirmDeleteCourtWithName', {
            name: courtToDelete?.name ?? '',
            strong: (chunks) => <span className='font-semibold'>{chunks}</span>,
          })}
        </p>
        <div className='mt-4 flex justify-end gap-2'>
          <button
            type='button'
            onClick={() => setCourtToDelete(null)}
            className='rounded-lg border border-[#d8e2f3] bg-white px-3 py-2 text-sm text-[#314866]'
          >
            {t('cancel')}
          </button>
          <button
            type='button'
            onClick={handleDeleteCourt}
            disabled={isMutating}
            className='rounded-lg bg-[#d94b64] px-3 py-2 text-sm font-semibold text-white disabled:opacity-60'
          >
            {t('delete')}
          </button>
        </div>
      </DashboardModal>
    </main>
  );
}
